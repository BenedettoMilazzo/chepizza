<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('translation_cache', function (Blueprint $table) {
            $table->id();
            $table->string('source_hash', 64);
            $table->string('source_lang', 8)->default('it');
            $table->string('target_lang', 8);
            $table->text('source_text');
            $table->text('translated_text');
            $table->timestamps();

            $table->unique(['source_hash', 'source_lang', 'target_lang'], 'translation_cache_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('translation_cache');
    }
};
