<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('sw_capacitacion_planes_pdf', function (Blueprint $table) {
            $table->id();
            $table->string('tipo', 3);
            $table->string('cod_cliente', 20)->nullable();
            $table->unsignedSmallInteger('anio')->nullable();
            $table->string('nombre_original', 255);
            $table->string('nombre_archivo', 255);
            $table->string('ruta_relativa', 500);
            $table->unsignedBigInteger('tamano')->nullable();
            $table->string('mime', 120)->nullable();
            $table->string('subido_por', 100)->nullable();
            $table->dateTime('fecha_creacion')->useCurrent();
            $table->dateTime('fecha_actualizacion')->nullable();
            $table->boolean('habilitado')->default(true);

            $table->index(
                ['tipo', 'cod_cliente', 'habilitado'],
                'idx_planes_pdf_tipo_cliente_hab'
            );
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('sw_capacitacion_planes_pdf');
    }
};
