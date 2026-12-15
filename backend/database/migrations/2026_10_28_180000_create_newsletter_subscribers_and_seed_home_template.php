<?php

use App\Models\RestaurantSetting;
use App\Support\HomeTemplateDefaults;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('newsletter_subscribers', function (Blueprint $table) {
            $table->id();
            $table->string('email')->unique();
            $table->string('source', 40)->nullable();
            $table->timestamp('consent_at')->nullable();
            $table->json('meta')->nullable();
            $table->timestamp('synced_getresponse_at')->nullable();
            $table->timestamp('synced_mailchimp_at')->nullable();
            $table->timestamps();
        });

        if (! RestaurantSetting::query()->where('key', 'home_template')->exists()) {
            RestaurantSetting::setValue('home_template', HomeTemplateDefaults::all());
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('newsletter_subscribers');
        RestaurantSetting::query()->where('key', 'home_template')->delete();
    }
};
