<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('restaurant_tables', function (Blueprint $table) {
            $table->unsignedTinyInteger('seats')->default(2)->after('label');
            $table->decimal('pos_x', 5, 2)->nullable()->after('seats');
            $table->decimal('pos_y', 5, 2)->nullable()->after('pos_x');
        });
    }

    public function down(): void
    {
        Schema::table('restaurant_tables', function (Blueprint $table) {
            $table->dropColumn(['seats', 'pos_x', 'pos_y']);
        });
    }
};
