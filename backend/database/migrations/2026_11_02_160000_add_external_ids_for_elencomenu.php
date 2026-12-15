<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            if (! Schema::hasColumn('products', 'external_id')) {
                $table->unsignedBigInteger('external_id')->nullable()->after('id');
            }
            if (! Schema::hasColumn('products', 'external_source')) {
                $table->string('external_source', 32)->nullable()->after('external_id');
            }
        });

        if (! $this->indexExists('products', 'products_external_source_external_id_unique')) {
            try {
                Schema::table('products', function (Blueprint $table) {
                    $table->unique(['external_source', 'external_id'], 'products_external_source_external_id_unique');
                });
            } catch (\Throwable) {
                // index may already exist under another name
            }
        }

        Schema::table('categories', function (Blueprint $table) {
            if (! Schema::hasColumn('categories', 'external_id')) {
                $table->unsignedBigInteger('external_id')->nullable()->after('id');
            }
            if (! Schema::hasColumn('categories', 'external_source')) {
                $table->string('external_source', 32)->nullable()->after('external_id');
            }
        });
    }

    public function down(): void
    {
        if ($this->indexExists('products', 'products_external_source_external_id_unique')) {
            try {
                Schema::table('products', function (Blueprint $table) {
                    $table->dropUnique('products_external_source_external_id_unique');
                });
            } catch (\Throwable) {
            }
        }

        Schema::table('products', function (Blueprint $table) {
            if (Schema::hasColumn('products', 'external_source')) {
                $table->dropColumn('external_source');
            }
            if (Schema::hasColumn('products', 'external_id')) {
                $table->dropColumn('external_id');
            }
        });

        Schema::table('categories', function (Blueprint $table) {
            if (Schema::hasColumn('categories', 'external_source')) {
                $table->dropColumn('external_source');
            }
            if (Schema::hasColumn('categories', 'external_id')) {
                $table->dropColumn('external_id');
            }
        });
    }

    private function indexExists(string $table, string $indexName): bool
    {
        try {
            $dbName = DB::getDatabaseName();
            $row = DB::selectOne(
                'SELECT COUNT(*) AS cnt FROM information_schema.statistics
                 WHERE table_schema = ? AND table_name = ? AND index_name = ?',
                [$dbName, $table, $indexName]
            );

            return ((int) ($row->cnt ?? 0)) > 0;
        } catch (\Throwable) {
            return false;
        }
    }
};
