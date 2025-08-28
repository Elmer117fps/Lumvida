// src/controllers/ExportController.js - VERSIÓN CORREGIDA CON ESTILOS FUNCIONALES
import * as XLSX from 'xlsx';

class ExportController {
  
  /**
   * Exportar datos del dashboard a Excel con diseño profesional
   */
  static exportarDashboardAExcel(datos, nombreArchivo = 'dashboard_departamentos') {
    try {
      const {
        resumenesDepartamentos,
        tiemposResolucion,
        tendenciasSemanal,
        tendenciasMensual,
        comparativoDepartamentos,
        reportesRaw,
        reportesFiltrados,
        filtrosAplicados
      } = datos;

      // Crear un nuevo libro de trabajo con soporte para estilos
      const workbook = XLSX.utils.book_new();
      
      // IMPORTANTE: Configurar el libro para soportar estilos
      workbook.Props = {
        Title: "Dashboard Ejecutivo - Servicios Municipales",
        Subject: "Análisis de Reportes Municipales",
        Author: "Sistema de Gestión Municipal",
        CreatedDate: new Date()
      };

      // Hoja 1: Resumen Ejecutivo con diseño
      const resumenEjecutivo = this._crearHojaResumenEjecutivo(
        resumenesDepartamentos, 
        filtrosAplicados,
        reportesFiltrados || reportesRaw
      );
      XLSX.utils.book_append_sheet(workbook, resumenEjecutivo, 'Resumen Ejecutivo');

      // Hoja 2: Comparativo Departamentos
      if (comparativoDepartamentos && comparativoDepartamentos.length > 0) {
        const hojaComparativo = this._crearHojaComparativo(comparativoDepartamentos);
        XLSX.utils.book_append_sheet(workbook, hojaComparativo, 'Comparativo');
      }

      // Hoja 3: Tiempos de Resolución
      if (tiemposResolucion && tiemposResolucion.length > 0) {
        const hojaTiempos = this._crearHojaTiempos(tiemposResolucion);
        XLSX.utils.book_append_sheet(workbook, hojaTiempos, 'Tiempos');
      }

      // Hoja 4: Tendencias Semanales
      if (tendenciasSemanal && tendenciasSemanal.length > 0) {
        const hojaTendencias = this._crearHojaTendencias(tendenciasSemanal, 'semanal');
        XLSX.utils.book_append_sheet(workbook, hojaTendencias, 'Tendencias Semanales');
      }

      // Hoja 5: Tendencias Mensuales
      if (tendenciasMensual && tendenciasMensual.length > 0) {
        const hojaTendenciasMensual = this._crearHojaTendencias(tendenciasMensual, 'mensual');
        XLSX.utils.book_append_sheet(workbook, hojaTendenciasMensual, 'Tendencias Mensuales');
      }

      // Hoja 6: Datos Detallados
      if (reportesRaw && reportesRaw.length > 0) {
        const hojaDetallada = this._crearHojaDetallada(reportesRaw);
        XLSX.utils.book_append_sheet(workbook, hojaDetallada, 'Datos Detallados');
      }

      // Hoja 7: Metadatos
      const hojaMetadatos = this._crearHojaMetadatos(filtrosAplicados);
      XLSX.utils.book_append_sheet(workbook, hojaMetadatos, 'Información');

      // Generar el archivo con opciones específicas para estilos
      const fechaActual = new Date().toISOString().split('T')[0];
      const nombreArchivoFinal = `${nombreArchivo}_${fechaActual}.xlsx`;
      
      // CONFIGURACIÓN CRÍTICA: Usar writeFileXLSX para mantener estilos
      XLSX.writeFileXLSX(workbook, nombreArchivoFinal, {
        bookType: 'xlsx',
        bookSST: false,
        type: 'binary',
        cellStyles: true,
        sheetStubs: false
      });
      
      return {
        success: true,
        mensaje: `Dashboard exportado exitosamente: "${nombreArchivoFinal}"`
      };
      
    } catch (error) {
      console.error('Error al exportar a Excel:', error);
      return {
        success: false,
        error: 'Error al generar el archivo Excel. Intente nuevamente.'
      };
    }
  }

  /**
   * Crear hoja de resumen ejecutivo con formato manual mejorado
   */
  static _crearHojaResumenEjecutivo(resumenesDepartamentos, filtrosAplicados, reportesFiltrados = []) {
    const datos = [];

    // HEADER PRINCIPAL CON FORMATO ESPECIAL
    datos.push(['=== DASHBOARD EJECUTIVO - SERVICIOS MUNICIPALES ===']);
    datos.push(['']);
    datos.push(['Generado el:', new Date().toLocaleDateString('es-MX', { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    })]);
    datos.push(['']);

    // FILTROS APLICADOS
    datos.push(['>>> CONFIGURACIÓN DE FILTROS APLICADOS <<<']);
    datos.push(['']);

    if (filtrosAplicados && Object.keys(filtrosAplicados).length > 0) {
      const filtrosBasicos = ['Ciudad', 'Departamento', 'Fecha Inicio', 'Fecha Fin', 'Estatus'];
      filtrosBasicos.forEach(filtro => {
        if (filtrosAplicados[filtro]) {
          datos.push([`• ${filtro}:`, `${filtrosAplicados[filtro]}`]);
        }
      });
    }
    datos.push(['']);

    // MÉTRICAS PRINCIPALES
    const totalReportesFiltrados = reportesFiltrados.length;
    const totalResueltosFromFiltered = reportesFiltrados.filter(r => {
      const estado = r.estatus || r.estado || '';
      return estado === 'resuelto' || estado === 'completado';
    }).length;
    const eficienciaGeneral = totalReportesFiltrados > 0 ? 
      ((totalResueltosFromFiltered / totalReportesFiltrados) * 100).toFixed(1) : 0;

    datos.push(['>>> MÉTRICAS GENERALES DEL PERÍODO <<<']);
    datos.push(['']);
    datos.push(['INDICADOR', 'VALOR', 'DESCRIPCIÓN']);
    datos.push(['────────────────', '────────────', '─────────────────────────────']);
    datos.push(['Total de Reportes', totalReportesFiltrados, 'Reportes registrados en el período']);
    datos.push(['Reportes Resueltos', totalResueltosFromFiltered, 'Casos completados exitosamente']);
    datos.push(['Eficiencia General', `${eficienciaGeneral}%`, 'Porcentaje de resolución efectiva']);
    datos.push(['Reportes Pendientes', totalReportesFiltrados - totalResueltosFromFiltered, 'Casos aún por resolver']);
    datos.push(['']);

    // ANÁLISIS POR DEPARTAMENTO
    datos.push(['>>> ANÁLISIS DETALLADO POR DEPARTAMENTO <<<']);
    datos.push(['']);
    datos.push([
      'DEPARTAMENTO',
      'TOTAL',
      'PENDIENTES', 
      'EN PROCESO',
      'RESUELTOS',
      'CANCELADOS',
      'EFICIENCIA (%)',
      'TIEMPO PROM. (días)',
      'VALORACIÓN (/5)'
    ]);
    datos.push([
      '═══════════════════',
      '═════',
      '═══════════', 
      '═══════════',
      '═════════',
      '═══════════',
      '═══════════════',
      '═══════════════════',
      '══════════════'
    ]);

    // Datos de departamentos con formato mejorado
    resumenesDepartamentos.forEach(dept => {
      datos.push([
        `📋 ${dept.nombre}`,
        `${dept.total} reportes`,
        `⏳ ${dept.pendientes}`,
        `🔄 ${dept.en_proceso}`,
        `✅ ${dept.resueltos}`,
        `❌ ${dept.cancelados}`,
        `📊 ${dept.eficiencia}%`,
        `⏱️ ${dept.tiempoPromedio} días`,
        `⭐ ${dept.valoracionPromedio || 0}/5`
      ]);
    });

    datos.push(['']);
    
    // RESUMEN DE HALLAZGOS PRINCIPALES
    const mejorDepartamento = resumenesDepartamentos.reduce((mejor, actual) => 
      parseFloat(actual.eficiencia) > parseFloat(mejor.eficiencia) ? actual : mejor
    );
    
    const peorDepartamento = resumenesDepartamentos.reduce((peor, actual) => 
      parseFloat(actual.eficiencia) < parseFloat(peor.eficiencia) ? actual : peor
    );

    datos.push(['>>> HALLAZGOS PRINCIPALES <<<']);
    datos.push(['']);
    datos.push(['🏆 Mejor Desempeño:', `${mejorDepartamento.nombre} (${mejorDepartamento.eficiencia}% eficiencia)`]);
    datos.push(['📉 Requiere Atención:', `${peorDepartamento.nombre} (${peorDepartamento.eficiencia}% eficiencia)`]);
    datos.push(['📈 Eficiencia Promedio:', `${(resumenesDepartamentos.reduce((sum, dept) => sum + parseFloat(dept.eficiencia), 0) / resumenesDepartamentos.length).toFixed(1)}%`]);
    
    // Crear la hoja con formato básico pero efectivo
    const hoja = XLSX.utils.aoa_to_sheet(datos);

    // Configurar anchos de columnas para mejor presentación
    hoja['!cols'] = [
      { wch: 25 }, // Departamento
      { wch: 15 }, // Total
      { wch: 12 }, // Pendientes
      { wch: 12 }, // En Proceso
      { wch: 12 }, // Resueltos
      { wch: 12 }, // Cancelados
      { wch: 18 }, // Eficiencia
      { wch: 22 }, // Tiempo Promedio
      { wch: 16 }  // Valoración
    ];

    // Configurar altura de filas para los headers
    hoja['!rows'] = [
      { hpt: 25 }, // Título principal
      null,
      null,
      null,
      { hpt: 20 }, // Sección filtros
      null,
      null, null, null, null, null,
      { hpt: 20 }, // Sección métricas
      null,
      { hpt: 18 }, // Headers métricas
    ];

    return hoja;
  }

  /**
   * Crear hoja comparativo con formato mejorado
   */
  static _crearHojaComparativo(comparativoDepartamentos) {
    const datos = [];

    datos.push(['=== ANÁLISIS COMPARATIVO DE DEPARTAMENTOS ===']);
    datos.push(['']);
    datos.push(['Comparación de rendimiento y eficiencia entre áreas de servicios municipales']);
    datos.push(['']);

    datos.push([
      'DEPARTAMENTO',
      'TOTAL REPORTES',
      'RESUELTOS',
      'EFICIENCIA (%)',
      'TIEMPO PROM.',
      'VALORACIÓN',
      'ÍNDICE DESEMPEÑO',
      'ESTATUS'
    ]);
    datos.push([
      '═══════════════════',
      '═══════════════',
      '═══════════',
      '═════════════',
      '══════════════',
      '══════════════',
      '══════════════════',
      '═══════════'
    ]);

    // Calcular índice de desempeño y agregar datos
    comparativoDepartamentos.forEach(dept => {
      const eficiencia = parseFloat(dept.porcentaje) || 0;
      const tiempo = parseFloat(dept.tiempoPromedio) || 0;
      const valoracion = parseFloat(dept.valoracion) || 0;
      
      const indiceDesempeno = Math.min(100, 
        (eficiencia * 0.5) + 
        (Math.max(0, (10 - tiempo)) * 3) + 
        (valoracion * 8)
      ).toFixed(1);

      let estatus;
      if (eficiencia >= 80) {
        estatus = '🏆 EXCELENTE';
      } else if (eficiencia >= 60) {
        estatus = '✅ BUENO';
      } else if (eficiencia >= 40) {
        estatus = '⚠️ REGULAR';
      } else {
        estatus = '❌ REQUIERE ATENCIÓN';
      }

      datos.push([
        `📋 ${dept.name}`,
        `${dept.reportes} casos`,
        `✅ ${dept.resueltos}`,
        `📊 ${dept.porcentaje}%`,
        `⏱️ ${dept.tiempoPromedio} días`,
        `⭐ ${dept.valoracion}/5`,
        `📈 ${indiceDesempeno}/100`,
        estatus
      ]);
    });

    datos.push(['']);
    datos.push(['>>> INTERPRETACIÓN DE RESULTADOS <<<']);
    datos.push(['']);
    datos.push(['🏆 Excelente: 80% o más de eficiencia']);
    datos.push(['✅ Bueno: 60-79% de eficiencia']);
    datos.push(['⚠️ Regular: 40-59% de eficiencia']);
    datos.push(['❌ Requiere Atención: Menos de 40% de eficiencia']);

    const hoja = XLSX.utils.aoa_to_sheet(datos);

    hoja['!cols'] = [
      { wch: 20 }, { wch: 16 }, { wch: 12 }, { wch: 15 }, 
      { wch: 16 }, { wch: 14 }, { wch: 18 }, { wch: 20 }
    ];

    return hoja;
  }

  /**
   * Crear hoja de tiempos con formato mejorado
   */
  static _crearHojaTiempos(tiemposResolucion) {
    const datos = [];

    datos.push(['=== ANÁLISIS DE TIEMPOS DE RESOLUCIÓN ===']);
    datos.push(['']);
    datos.push(['Tiempo promedio de resolución por departamento y período (expresado en días)']);
    datos.push(['']);

    datos.push([
      'PERÍODO',
      'BASURA ACUMULADA',
      'ALUMBRADO PÚBLICO',
      'DRENAJES OBSTRUIDOS',
      'BACHEO',
      'PROMEDIO GENERAL'
    ]);
    datos.push([
      '═══════════════',
      '═══════════════════',
      '═══════════════════',
      '═══════════════════',
      '═══════════',
      '═══════════════════'
    ]);

    tiemposResolucion.forEach(semana => {
      const basura = semana.Basura || 0;
      const alumbrado = semana.Alumbrado || 0;
      const drenaje = semana.Drenaje || 0;
      const bacheo = semana.Bacheo || 0;
      
      const promedio = ((basura + alumbrado + drenaje + bacheo) / 4).toFixed(1);

      datos.push([
        `📅 ${semana.semana}`,
        `🗑️ ${basura} días`,
        `💡 ${alumbrado} días`,
        `💧 ${drenaje} días`,
        `🛣️ ${bacheo} días`,
        `📊 ${promedio} días`
      ]);
    });

    datos.push(['']);
    datos.push(['>>> ANÁLISIS DE TENDENCIAS <<<']);
    datos.push(['']);
    datos.push(['• Tiempos menores a 3 días: ✅ EXCELENTE']);
    datos.push(['• Tiempos de 3-7 días: ✅ BUENO']);
    datos.push(['• Tiempos de 8-15 días: ⚠️ REGULAR']);
    datos.push(['• Tiempos mayores a 15 días: ❌ REQUIERE MEJORA']);

    const hoja = XLSX.utils.aoa_to_sheet(datos);

    hoja['!cols'] = [
      { wch: 20 }, { wch: 20 }, { wch: 20 }, { wch: 20 }, { wch: 16 }, { wch: 20 }
    ];

    return hoja;
  }

  /**
   * Crear hoja de tendencias con formato mejorado
   */
  static _crearHojaTendencias(tendencias, tipo) {
    const datos = [];

    datos.push([`=== ANÁLISIS DE TENDENCIAS ${tipo.toUpperCase()} ===`]);
    datos.push(['']);
    datos.push([`Evolución ${tipo} de reportes por departamento con análisis de tendencias`]);
    datos.push(['']);

    const headers = [
      tipo === 'semanal' ? 'SEMANA/MES' : 'MES',
      'TOTAL',
      'RESUELTOS',
      'PENDIENTES',
      'BASURA',
      'ALUMBRADO',
      'DRENAJES',
      'BACHEO',
      'EFICIENCIA',
      'TENDENCIA'
    ];

    datos.push(headers);
    datos.push(headers.map(() => '═══════════'));

    tendencias.forEach((periodo, index) => {
      let tendencia = '→ ESTABLE';
      let trendIcon = '📊';
      
      if (index > 0) {
        const anterior = tendencias[index - 1].eficiencia;
        const actual = periodo.eficiencia;
        if (actual > anterior) {
          tendencia = '↗️ MEJORANDO';
          trendIcon = '📈';
        } else if (actual < anterior) {
          tendencia = '↘️ DECLINANDO';
          trendIcon = '📉';
        }
      }

      const fila = [
        `📅 ${tipo === 'semanal' ? periodo.semana : periodo.mes}`,
        `📋 ${periodo.total}`,
        `✅ ${periodo.resueltos}`,
        `⏳ ${periodo.pendientes}`,
        `🗑️ ${periodo.basura}`,
        `💡 ${periodo.alumbrado}`,
        `💧 ${periodo.drenaje}`,
        `🛣️ ${periodo.bacheo}`,
        `📊 ${periodo.eficiencia}%`,
        `${trendIcon} ${tendencia}`
      ];

      datos.push(fila);
    });

    datos.push(['']);
    datos.push(['>>> INTERPRETACIÓN DE TENDENCIAS <<<']);
    datos.push(['']);
    datos.push(['📈 MEJORANDO: Eficiencia aumentando respecto al período anterior']);
    datos.push(['📉 DECLINANDO: Eficiencia disminuyendo respecto al período anterior']);
    datos.push(['📊 ESTABLE: Eficiencia similar al período anterior']);

    const hoja = XLSX.utils.aoa_to_sheet(datos);

    hoja['!cols'] = [
      { wch: 18 }, { wch: 10 }, { wch: 12 }, { wch: 12 }, 
      { wch: 10 }, { wch: 12 }, { wch: 12 }, { wch: 10 }, 
      { wch: 12 }, { wch: 18 }
    ];

    return hoja;
  }

  /**
   * Crear hoja detallada simplificada
   */
  static _crearHojaDetallada(reportes) {
    const datos = [];

    datos.push(['=== BASE DE DATOS COMPLETA DE REPORTES ===']);
    datos.push(['']);
    datos.push([`Total de registros disponibles: ${reportes.length}`]);
    datos.push(['Mostrando primeros 1,000 registros para optimizar rendimiento']);
    datos.push(['']);

    datos.push([
      'ID REPORTE',
      'CATEGORÍA',
      'ESTADO ACTUAL',
      'FECHA CREACIÓN',
      'FECHA RESOLUCIÓN',
      'DÍAS RESOLUCIÓN',
      'DIRECCIÓN COMPLETA',
      'COLONIA',
      'VALORACIÓN USUARIO',
      'COMENTARIOS'
    ]);

    const reportesLimitados = reportes.slice(0, 1000);
    
    reportesLimitados.forEach((reporte, index) => {
      datos.push([
        `#${reporte.id || index + 1}`,
        `📋 ${reporte.categoria || 'Sin categoría'}`,
        `${this._getEstadoIcon(reporte.estado || reporte.estatus)} ${reporte.estado || reporte.estatus || 'Pendiente'}`,
        reporte.fechaFormateada || (reporte.fechaObj ? reporte.fechaObj.toLocaleDateString() : 'Sin fecha'),
        reporte.fechaResolucion ? 
          (reporte.fechaResolucion.seconds ? 
            new Date(reporte.fechaResolucion.seconds * 1000).toLocaleDateString() : 
            new Date(reporte.fechaResolucion).toLocaleDateString()) : 'Pendiente',
        reporte.tiempoResolucion ? `${reporte.tiempoResolucion.toFixed(1)} días` : 'N/A',
        reporte.direccion || 'Sin dirección registrada',
        reporte.colonia || 'Sin especificar',
        reporte.valoracion ? `⭐ ${reporte.valoracion}/5` : 'Sin valorar',
        reporte.comentario ? reporte.comentario.substring(0, 100) + (reporte.comentario.length > 100 ? '...' : '') : 'Sin comentarios'
      ]);
    });

    if (reportes.length > 1000) {
      datos.push(['']);
      datos.push([`NOTA: Se muestran los primeros 1,000 registros de ${reportes.length} registros totales.`]);
      datos.push(['Para obtener el conjunto completo de datos, contacte al administrador del sistema.']);
    }

    const hoja = XLSX.utils.aoa_to_sheet(datos);

    hoja['!cols'] = [
      { wch: 15 }, { wch: 18 }, { wch: 16 }, { wch: 15 }, 
      { wch: 15 }, { wch: 15 }, { wch: 30 }, { wch: 15 }, 
      { wch: 16 }, { wch: 40 }
    ];

    return hoja;
  }

  /**
   * Crear hoja de metadatos
   */
  static _crearHojaMetadatos(filtrosAplicados) {
    const datos = [];

    datos.push(['=== INFORMACIÓN TÉCNICA DEL REPORTE ===']);
    datos.push(['']);
    
    datos.push(['>>> INFORMACIÓN DEL SISTEMA <<<']);
    datos.push(['Sistema:', '🏛️ Plataforma de Gestión Municipal']);
    datos.push(['Módulo:', '📊 Dashboard Ejecutivo de Departamentos']);
    datos.push(['Versión:', '2.0 Professional Edition']);
    datos.push(['Generado por:', '👤 Jefe de Departamento']);
    datos.push(['Fecha de generación:', new Date().toLocaleString('es-MX')]);
    datos.push(['']);

    datos.push(['>>> CONFIGURACIÓN DE FILTROS UTILIZADOS <<<']);
    if (filtrosAplicados && Object.keys(filtrosAplicados).length > 0) {
      Object.entries(filtrosAplicados).forEach(([key, value]) => {
        datos.push([`• ${key}:`, `${value}`]);
      });
    } else {
      datos.push(['Sin filtros específicos aplicados - Se incluyen todos los datos disponibles']);
    }
    datos.push(['']);

    datos.push(['>>> ESTRUCTURA DEL REPORTE <<<']);
    datos.push(['HOJA', 'CONTENIDO', 'PROPÓSITO ANALÍTICO']);
    datos.push(['────────────────', '─────────────────────────────', '─────────────────────────']);
    datos.push(['📊 Resumen Ejecutivo', 'KPIs y métricas principales', 'Vista de alto nivel para directivos']);
    datos.push(['📈 Comparativo', 'Análisis entre departamentos', 'Benchmarking interno']);
    datos.push(['⏱️ Tiempos', 'Análisis temporal de resolución', 'Control de SLAs y eficiencia']);
    datos.push(['📅 Tendencias Semanales', 'Evolución semanal detallada', 'Análisis de patrones cortos']);
    datos.push(['📆 Tendencias Mensuales', 'Evolución mensual agregada', 'Análisis estratégico de largo plazo']);
    datos.push(['🗃️ Datos Detallados', 'Base de datos completa', 'Análisis granular y auditoría']);
    datos.push(['ℹ️ Información', 'Metadatos y metodología', 'Documentación técnica']);
    datos.push(['']);

    datos.push(['>>> METODOLOGÍA DE CÁLCULO <<<']);
    datos.push(['📊 Eficiencia:', 'Reportes Resueltos ÷ Total Reportes × 100']);
    datos.push(['⏱️ Tiempo de Resolución:', 'Fecha Resolución - Fecha Creación (en días)']);
    datos.push(['⭐ Valoración:', 'Promedio de calificaciones de usuarios (escala 1-5)']);
    datos.push(['📈 Índice de Desempeño:', 'Métrica compuesta: Eficiencia×50% + Tiempo×30% + Valoración×20%']);
    datos.push(['📊 Tendencia:', 'Comparación entre períodos consecutivos']);

    const hoja = XLSX.utils.aoa_to_sheet(datos);

    hoja['!cols'] = [
      { wch: 25 }, { wch: 40 }, { wch: 35 }
    ];

    return hoja;
  }

  /**
   * Obtener icono según estado
   */
  static _getEstadoIcon(estado) {
    const iconos = {
      'pendiente': '⏳',
      'en_proceso': '🔄',
      'en proceso': '🔄',
      'en progreso': '🔄',
      'asignado': '👤',
      'en revisión': '🔍',
      'resuelto': '✅',
      'completado': '✅',
      'cancelado': '❌'
    };
    
    return iconos[estado?.toLowerCase()] || '📋';
  }

  /**
   * Exportar gráfica específica
   */
  static exportarGraficaEspecifica(datos, nombreGrafica, tipoGrafica = 'tabla') {
    try {
      const workbook = XLSX.utils.book_new();
      
      let hoja;
      switch (tipoGrafica) {
        case 'comparativo':
          hoja = this._crearHojaComparativo(datos);
          break;
        case 'tiempos':
          hoja = this._crearHojaTiempos(datos);
          break;
        case 'tendencias_semanal':
          hoja = this._crearHojaTendencias(datos, 'semanal');
          break;
        case 'tendencias_mensual':
          hoja = this._crearHojaTendencias(datos, 'mensual');
          break;
        default:
          hoja = this._crearHojaGenerica(datos, nombreGrafica);
      }

      XLSX.utils.book_append_sheet(workbook, hoja, nombreGrafica);

      const fechaActual = new Date().toISOString().split('T')[0];
      const nombreArchivo = `${nombreGrafica.toLowerCase().replace(/\s+/g, '_')}_${fechaActual}.xlsx`;
      
      // Usar writeFileXLSX para mejor compatibilidad
      XLSX.writeFileXLSX(workbook, nombreArchivo);
      
      return {
        success: true,
        mensaje: `Gráfica "${nombreGrafica}" exportada exitosamente`
      };
      
    } catch (error) {
      console.error('Error al exportar gráfica específica:', error);
      return {
        success: false,
        error: 'Error al exportar la gráfica. Intente nuevamente.'
      };
    }
  }

  /**
   * Crear hoja genérica
   */
  static _crearHojaGenerica(datos, nombreGrafica) {
    const datosFormateados = [];

    datosFormateados.push([`=== ${nombreGrafica.toUpperCase()} ===`]);
    datosFormateados.push(['']);
    datosFormateados.push([`Datos exportados el: ${new Date().toLocaleString('es-MX')}`]);
    datosFormateados.push(['']);

    if (Array.isArray(datos) && datos.length > 0) {
      if (typeof datos[0] === 'object') {
        const headers = Object.keys(datos[0]);
        datosFormateados.push(headers);

        datos.forEach(item => {
          const fila = headers.map(header => item[header] || '');
          datosFormateados.push(fila);
        });
      } else {
        datos.forEach(item => {
          datosFormateados.push([item]);
        });
      }
    }

    const hoja = XLSX.utils.aoa_to_sheet(datosFormateados);

    if (datosFormateados.length > 4) {
      const numColumnas = datosFormateados[4] ? datosFormateados[4].length : 1;
      
      for (let i = 0; i < numColumnas; i++) {
        const col = String.fromCharCode(65 + i);
        // Aplicar formato básico a los headers
        if (hoja[`${col}5`]) {
          hoja[`${col}5`].s = {
            font: { bold: true },
            fill: { fgColor: { rgb: "CCCCCC" } }
          };
        }
      }
    }

    return hoja;
  }
}

export default ExportController;