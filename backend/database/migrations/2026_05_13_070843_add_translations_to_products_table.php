<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{

    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            
            
        });
        Schema::table('categories', function (Blueprint $table)
        {
        });

    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn([
                'name','name_en',
                'description','description_en',
            ]);
        });
        Schema::table('categories', function (Blueprint $table)
        {
            $table->dropColumn([
                'name','name_en',
            ]);
        });

    }
};
