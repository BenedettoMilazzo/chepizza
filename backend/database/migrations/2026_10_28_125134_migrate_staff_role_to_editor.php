<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('users')->where('role', 'staff')->update(['role' => 'editor']);
    }

    public function down(): void
    {
        DB::table('users')->where('role', 'editor')->update(['role' => 'staff']);
    }
};
