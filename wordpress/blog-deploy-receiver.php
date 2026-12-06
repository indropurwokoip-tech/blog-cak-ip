<?php
/**
 * Plugin Name: Blog Deploy Receiver
 * Description: Menerima ZIP hasil build dari GitHub Actions, memvalidasi token, lalu mengekstraknya ke folder statis.
 * Version: 1.0.0
 * Author: Cak IP
 *
 * Pasang sebagai must-use plugin di wp-content/mu-plugins/, atau sebagai plugin
 * biasa di wp-content/plugins/blog-deploy-receiver/.
 *
 * Konstanta yang dibaca dari wp-config.php:
 *   BLOG_DEPLOY_TOKEN      (wajib) token Bearer, minimal 32 karakter acak
 *   BLOG_DEPLOY_DIR        (opsional) folder tujuan, default ABSPATH . 'catatan'
 *   BLOG_DEPLOY_MAX_BYTES  (opsional) batas ukuran ZIP, default 100 MB
 */

if (!defined('ABSPATH')) {
    exit;
}

function blog_deploy_config($name, $default = '')
{
    return defined($name) ? constant($name) : $default;
}

/**
 * Hapus folder beserta isinya.
 */
function blog_deploy_remove_dir($dir)
{
    if (!is_dir($dir)) {
        return;
    }

    try {
        $items = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS),
            RecursiveIteratorIterator::CHILD_FIRST
        );

        foreach ($items as $item) {
            if ($item->isDir()) {
                @rmdir($item->getPathname());
            } else {
                @unlink($item->getPathname());
            }
        }
    } catch (Exception $e) {
        // Folder sudah tidak ada atau tidak bisa dibaca; abaikan.
    }

    @rmdir($dir);
}

/**
 * Autentikasi: Authorization: Bearer <BLOG_DEPLOY_TOKEN>.
 */
function blog_deploy_permission(WP_REST_Request $request)
{
    $expected = (string) blog_deploy_config('BLOG_DEPLOY_TOKEN');

    if ($expected === '') {
        return new WP_Error(
            'blog_deploy_unconfigured',
            'BLOG_DEPLOY_TOKEN belum diatur di wp-config.php.',
            ['status' => 500]
        );
    }

    $header = (string) $request->get_header('authorization');

    // Sebagian server Apache menyembunyikan header Authorization.
    if ($header === '' && isset($_SERVER['REDIRECT_HTTP_AUTHORIZATION'])) {
        $header = (string) $_SERVER['REDIRECT_HTTP_AUTHORIZATION'];
    }

    if (!preg_match('/^Bearer\s+(.+)$/i', $header, $matches)) {
        return new WP_Error(
            'blog_deploy_unauthorized',
            'Header Authorization: Bearer tidak ditemukan.',
            ['status' => 401]
        );
    }

    if (!hash_equals($expected, trim($matches[1]))) {
        return new WP_Error('blog_deploy_forbidden', 'Token tidak valid.', ['status' => 403]);
    }

    return true;
}

/**
 * Terima ZIP, validasi, ekstrak ke folder staging, lalu tukar dengan folder aktif.
 */
function blog_deploy_handle(WP_REST_Request $request)
{
    if (!class_exists('ZipArchive')) {
        return new WP_Error(
            'blog_deploy_zip_missing',
            'Ekstensi PHP ZipArchive tidak tersedia di server.',
            ['status' => 500]
        );
    }

    if (get_transient('blog_deploy_lock')) {
        return new WP_Error(
            'blog_deploy_busy',
            'Deploy lain sedang berjalan. Coba lagi beberapa saat.',
            ['status' => 429]
        );
    }

    set_transient('blog_deploy_lock', 1, 5 * MINUTE_IN_SECONDS);

    $staging = '';

    try {
        $files = $request->get_file_params();

        if (empty($files['file']) || !isset($files['file']['tmp_name'])) {
            return new WP_Error(
                'blog_deploy_no_file',
                'Field "file" tidak ditemukan pada request.',
                ['status' => 400]
            );
        }

        $file = $files['file'];
        $error = isset($file['error']) ? (int) $file['error'] : UPLOAD_ERR_NO_FILE;

        if ($error !== UPLOAD_ERR_OK) {
            return new WP_Error(
                'blog_deploy_upload_error',
                'Upload gagal dengan kode ' . $error . '.',
                ['status' => 400]
            );
        }

        $max = (int) blog_deploy_config('BLOG_DEPLOY_MAX_BYTES', 104857600);

        if (isset($file['size']) && (int) $file['size'] > $max) {
            return new WP_Error(
                'blog_deploy_too_large',
                'Ukuran ZIP melebihi batas ' . size_format($max) . '.',
                ['status' => 413]
            );
        }

        $target = rtrim((string) blog_deploy_config('BLOG_DEPLOY_DIR', ABSPATH . 'catatan'), '/\\');

        if ($target === '') {
            return new WP_Error(
                'blog_deploy_no_target',
                'BLOG_DEPLOY_DIR tidak valid.',
                ['status' => 500]
            );
        }

        $protected = array_filter([
            rtrim(ABSPATH, '/\\'),
            rtrim(WP_CONTENT_DIR, '/\\'),
            rtrim(ABSPATH . 'wp-admin', '/\\'),
            rtrim(ABSPATH . 'wp-includes', '/\\'),
        ]);

        if (in_array($target, $protected, true)) {
            return new WP_Error(
                'blog_deploy_unsafe_target',
                'BLOG_DEPLOY_DIR tidak boleh menunjuk ke folder inti WordPress.',
                ['status' => 500]
            );
        }

        $zip = new ZipArchive();

        if ($zip->open($file['tmp_name']) !== true) {
            return new WP_Error(
                'blog_deploy_bad_zip',
                'File yang diunggah bukan ZIP yang valid.',
                ['status' => 422]
            );
        }

        for ($i = 0; $i < $zip->numFiles; $i++) {
            $name = str_replace('\\', '/', (string) $zip->getNameIndex($i));

            if (
                $name === '' ||
                strpos($name, '/') === 0 ||
                preg_match('#(^|/)\.\.(/|$)#', $name)
            ) {
                $zip->close();

                return new WP_Error(
                    'blog_deploy_unsafe_zip',
                    'ZIP berisi path yang tidak aman.',
                    ['status' => 422]
                );
            }
        }

        wp_mkdir_p(dirname($target));

        $staging = $target . '-staging-' . wp_generate_password(8, false);

        if (!wp_mkdir_p($staging)) {
            $zip->close();

            return new WP_Error(
                'blog_deploy_mkdir_failed',
                'Tidak bisa membuat folder staging.',
                ['status' => 500]
            );
        }

        if (!$zip->extractTo($staging)) {
            $zip->close();

            return new WP_Error(
                'blog_deploy_extract_failed',
                'Gagal mengekstrak ZIP.',
                ['status' => 500]
            );
        }

        $zip->close();

        if (!is_file($staging . '/index.html')) {
            return new WP_Error(
                'blog_deploy_no_index',
                'ZIP tidak berisi index.html di root folder.',
                ['status' => 422]
            );
        }

        $backup = $target . '-backup-' . wp_generate_password(8, false);

        if (is_dir($target) && !@rename($target, $backup)) {
            return new WP_Error(
                'blog_deploy_swap_failed',
                'Tidak bisa memindahkan folder lama.',
                ['status' => 500]
            );
        }

        if (!@rename($staging, $target)) {
            if (is_dir($backup)) {
                @rename($backup, $target);
            }

            return new WP_Error(
                'blog_deploy_swap_failed',
                'Tidak bisa mengaktifkan hasil build.',
                ['status' => 500]
            );
        }

        $staging = '';
        blog_deploy_remove_dir($backup);

        return new WP_REST_Response(
            [
                'ok' => true,
                'target' => $target,
                'commit' => sanitize_text_field((string) $request->get_param('commit')),
                'message' => 'Deploy berhasil.',
            ],
            200
        );
    } finally {
        if ($staging !== '') {
            blog_deploy_remove_dir($staging);
        }

        delete_transient('blog_deploy_lock');
    }
}

add_action('rest_api_init', function () {
    register_rest_route('blog-deploy/v1', '/upload', [
        'methods' => 'POST',
        'callback' => 'blog_deploy_handle',
        'permission_callback' => 'blog_deploy_permission',
    ]);
});
