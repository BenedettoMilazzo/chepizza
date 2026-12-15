<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('first_name')->nullable()->after('name');
            $table->string('last_name')->nullable()->after('first_name');
            $table->string('phone_mobile', 40)->nullable()->after('phone');
            $table->string('codice_fiscale', 16)->nullable()->after('phone_mobile');
            $table->date('date_of_birth')->nullable()->after('codice_fiscale');
            $table->string('company_name')->nullable()->after('date_of_birth');
            $table->string('vat_number', 32)->nullable()->after('company_name');
            $table->string('pec')->nullable()->after('vat_number');
            $table->string('sdi_code', 7)->nullable()->after('pec');
            $table->boolean('marketing_opt_in')->default(false)->after('sdi_code');
            $table->text('notes')->nullable()->after('marketing_opt_in');
        });

        // Split existing name into first/last where possible
        DB::table('users')->orderBy('id')->chunkById(100, function ($rows) {
            foreach ($rows as $row) {
                $parts = preg_split('/\s+/', trim((string) $row->name), 2);
                DB::table('users')->where('id', $row->id)->update([
                    'first_name' => $parts[0] ?? null,
                    'last_name' => $parts[1] ?? null,
                ]);
            }
        });

        DB::table('users')->where('role', 'customer')->update(['role' => 'user']);
    }

    public function down(): void
    {
        DB::table('users')->where('role', 'user')->update(['role' => 'customer']);

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn([
                'first_name',
                'last_name',
                'phone_mobile',
                'codice_fiscale',
                'date_of_birth',
                'company_name',
                'vat_number',
                'pec',
                'sdi_code',
                'marketing_opt_in',
                'notes',
            ]);
        });
    }
};
