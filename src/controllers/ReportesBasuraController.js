// src/controllers/ReportesBasuraController.js - COMPLETO CON REAL-TIME
import { 
  collection, 
  getDocs, 
  query, 
  where, 
  doc, 
  updateDoc, 
  orderBy,
  onSnapshot  // NUEVO para real-time
} from 'firebase/firestore';
import { db } from '../models/firebase';
import { CATEGORIAS } from '../models/reporteModel';
import { BrigadaController } from '../controllers/BrigadaController';
import { jsPDF } from 'jspdf';

/**
 * Controlador que contiene toda la lógica de negocio para reportes de basura acumulada
 */
export class ReportesBasuraController {
  
  // NUEVO: Variables para manejar real-time
  static activeListener = null;
  
  /**
   * NUEVO: Iniciar escucha en tiempo real de reportes de basura
   */
  static iniciarEscuchaReportes(callback) {
    try {
      const reportesRef = collection(db, "reportes");
      const q = query(reportesRef, where("categoria", "==", CATEGORIAS.BASURA));
      
      console.log('🎯 Iniciando listener para reportes de BASURA...');
      
      this.activeListener = onSnapshot(q, (querySnapshot) => {
        console.log('🔄 BASURA Listener recibió cambios:', querySnapshot.size, 'documentos');
        
        const reportesData = [];
        querySnapshot.forEach((doc) => {
          const data = doc.data();
          reportesData.push({
            id: doc.id,
            ...data
          });
        });
        
        // Ordenar por fecha descendente
        reportesData.sort((a, b) => {
          const fechaA = this.parsearFecha(a.fecha);
          const fechaB = this.parsearFecha(b.fecha);
          return fechaB - fechaA;
        });
        
        console.log('📊 BASURA Reportes procesados:', reportesData.length);
        
        if (callback) {
          callback({ success: true, data: reportesData });
        }
      }, (error) => {
        console.error('❌ Error en listener BASURA:', error);
        if (callback) {
          callback({ 
            success: false, 
            error: "Error al escuchar cambios en los reportes" 
          });
        }
      });
      
      console.log('✅ Listener BASURA configurado');
      return this.activeListener;
    } catch (error) {
      console.error('❌ Error al iniciar listener BASURA:', error);
      return null;
    }
  }
  
  /**
   * NUEVO: Detener la escucha en tiempo real
   */
  static detenerEscuchaReportes() {
    if (this.activeListener) {
      this.activeListener();
      this.activeListener = null;
    }
  }

  /**
   * Cargar todos los reportes de basura desde Firestore (método original como fallback)
   */
  static async cargarReportes() {
    try {
      const reportesRef = collection(db, "reportes");
      
      let querySnapshot;
      try {
        const q = query(
          reportesRef, 
          where("categoria", "==", CATEGORIAS.BASURA),
          orderBy("fecha", "desc")
        );
        querySnapshot = await getDocs(q);
      } catch (indexError) {
        const q = query(reportesRef, where("categoria", "==", CATEGORIAS.BASURA));
        querySnapshot = await getDocs(q);
      }
      
      const reportesData = [];
      querySnapshot.forEach((doc) => {
        reportesData.push({
          id: doc.id,
          ...doc.data()
        });
      });
      
      reportesData.sort((a, b) => {
        const fechaA = this.parsearFecha(a.fecha);
        const fechaB = this.parsearFecha(b.fecha);
        return fechaB - fechaA;
      });
      
      return { success: true, data: reportesData };
    } catch (error) {
      return { 
        success: false, 
        error: "Error al cargar los reportes. Por favor, intenta de nuevo." 
      };
    }
  }

  /**
   * NUEVO: Obtener todas las imágenes del reporte
   */
  static obtenerTodasLasImagenes(reporte) {
    const imagenes = [];
    if (reporte.imagenes && Array.isArray(reporte.imagenes)) {
      imagenes.push(...reporte.imagenes);
    }
    if (reporte.foto && !imagenes.includes(reporte.foto)) {
      imagenes.push(reporte.foto);
    }
    return imagenes;
  }

  /**
   * Parsear fecha desde diferentes formatos
   */
  static parsearFecha(fechaData) {
    try {
      if (fechaData && fechaData.seconds) {
        return new Date(fechaData.seconds * 1000);
      } else if (fechaData instanceof Date) {
        return fechaData;
      } else if (fechaData) {
        return new Date(fechaData);
      } else {
        return new Date(0);
      }
    } catch (e) {
      return new Date(0);
    }
  }

  /**
   * Cargar brigadas disponibles para basura
   */
  static async cargarBrigadasDisponibles() {
    try {
      const resultado = await BrigadaController.obtenerBrigadasDisponibles(CATEGORIAS.BASURA);
      if (resultado.success) {
        return { success: true, data: resultado.data };
      } else {
        return { success: false, data: [] };
      }
    } catch (error) {
      return { success: false, data: [] };
    }
  }

  /**
   * Asignar reporte a brigada
   */
  static async asignarBrigadaReporte(reporteId, brigadaId) {
    if (!brigadaId || brigadaId === '') {
      return { success: true };
    }

    try {
      const usuarioActual = localStorage.getItem('username') || 'Sistema';
      
      const resultado = await BrigadaController.asignarReporte(
        brigadaId,
        reporteId,
        usuarioActual
      );

      return resultado;
    } catch (error) {
      return {
        success: false,
        error: "Error al asignar el reporte a la brigada"
      };
    }
  }

  /**
   * Desasignar reporte de brigada
   */
  static async desasignarReporte(brigadaId, reporteId) {
    if (!brigadaId) {
      return {
        success: false,
        error: "Este reporte no tiene brigada asignada"
      };
    }

    try {
      const resultado = await BrigadaController.desasignarReporte(brigadaId, reporteId);
      return resultado;
    } catch (error) {
      return {
        success: false,
        error: "Error al desasignar el reporte"
      };
    }
  }

  /**
   * Actualizar estado del reporte
   */
  static async actualizarEstadoReporte(reporteId, nuevoEstado) {
    if (!reporteId) {
      return { success: false, error: "No hay un reporte seleccionado válido" };
    }
    
    try {
      const reporteRef = doc(db, "reportes", reporteId);
      const datosActualizacion = { estado: nuevoEstado };
      
      if (nuevoEstado === 'resuelto' || nuevoEstado === 'completado') {
        datosActualizacion.fechaResolucion = new Date();
      }
      
      await updateDoc(reporteRef, datosActualizacion);
      
      return {
        success: true,
        data: {
          nuevoEstado,
          fechaResolucion: datosActualizacion.fechaResolucion || null
        }
      };
    } catch (error) {
      return {
        success: false,
        error: "Ocurrió un error al actualizar el estado del reporte. Intente nuevamente."
      };
    }
  }

  /**
   * Generar PDF del reporte
   */
  static async generarPDF(reporte) {
    if (!reporte) {
      return { success: false, error: "No se proporcionó un reporte válido" };
    }
    
    try {
      const pdf = new jsPDF();
      
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(16);
      
      pdf.text(`Reporte de Basura Acumulada - Folio: ${reporte.folio || 'N/A'}`, 15, 20);
      
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(12);
      
      let yPos = 40;
      const lineHeight = 10;
      
      pdf.text(`Fecha de reporte: ${this.formatearFecha(reporte.fecha)}`, 15, yPos);
      yPos += lineHeight;
      
      pdf.text(`Estado: ${reporte.estado ? reporte.estado.charAt(0).toUpperCase() + reporte.estado.slice(1) : 'Pendiente'}`, 15, yPos);
      yPos += lineHeight;
      
      pdf.text(`Dirección: ${reporte.direccion || 'No especificada'}`, 15, yPos);
      yPos += lineHeight;
      
      if (reporte.fechaResolucion) {
        pdf.text(`Fecha de resolución: ${this.formatearFecha(reporte.fechaResolucion)}`, 15, yPos);
        yPos += lineHeight;
      }
      
      if (reporte.brigadaAsignada) {
        pdf.text(`Brigada asignada: ${reporte.brigadaAsignada.nombre}`, 15, yPos);
        yPos += lineHeight;
      }
      
      if (reporte.comentario) {
        yPos += lineHeight;
        pdf.setFont("helvetica", "bold");
        pdf.text('Comentarios:', 15, yPos);
        yPos += lineHeight;
        
        pdf.setFont("helvetica", "normal");
        const commentLines = pdf.splitTextToSize(reporte.comentario, 180);
        pdf.text(commentLines, 15, yPos);
        yPos += (lineHeight * commentLines.length);
      }
      
      if (reporte.foto) {
        try {
          yPos += lineHeight * 2;
          
          pdf.setFont("helvetica", "bold");
          pdf.text('Imagen del reporte:', 15, yPos);
          yPos += lineHeight;
          
          if (yPos > 180) {
            pdf.addPage();
            yPos = 30;
          }
          
          pdf.addImage(reporte.foto, 'JPEG', 15, yPos, 180, 100);
        } catch (imgError) {
          pdf.setFont("helvetica", "normal");
          pdf.text("No se pudo cargar la imagen del reporte.", 15, yPos + 10);
        }
      }
      
      const pageCount = pdf.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        pdf.setPage(i);
        pdf.setFontSize(10);
        pdf.text(`Página ${i} de ${pageCount} - Generado el ${new Date().toLocaleDateString()}`, pdf.internal.pageSize.getWidth() / 2, pdf.internal.pageSize.getHeight() - 10, { align: 'center' });
      }
      
      pdf.save(`Reporte_Basura_${reporte.folio || reporte.id}.pdf`);
      
      return { success: true };
      
    } catch (error) {
      return {
        success: false,
        error: "Ocurrió un error al generar el PDF. Intente nuevamente."
      };
    }
  }

  /**
   * Verificar si una fecha está dentro del rango especificado
   */
  static estaEnRangoFecha(fechaReporte, fechaInicio, fechaFin) {
    if (!fechaInicio && !fechaFin) {
      return true;
    }
    
    const fecha = this.parsearFecha(fechaReporte);
    const inicio = fechaInicio ? new Date(fechaInicio + 'T00:00:00') : null;
    const fin = fechaFin ? new Date(fechaFin + 'T23:59:59') : null;
    
    if (inicio && fecha < inicio) {
      return false;
    }
    
    if (fin && fecha > fin) {
      return false;
    }
    
    return true;
  }

  /**
   * Filtrar reportes según estado y fechas
   */
  static filtrarReportes(reportes, filtroEstado, fechaInicio = '', fechaFin = '') {
    return reportes.filter(reporte => {
      if (filtroEstado !== 'todos' && reporte.estado !== filtroEstado) {
        return false;
      }
      
      if (!this.estaEnRangoFecha(reporte.fecha, fechaInicio, fechaFin)) {
        return false;
      }
      
      return true;
    }).sort((a, b) => {
      const fechaA = this.parsearFecha(a.fecha);
      const fechaB = this.parsearFecha(b.fecha);
      return fechaB - fechaA;
    });
  }

  /**
   * Calcular estadísticas de los reportes filtrados
   */
  static calcularEstadisticas(reportes) {
    return {
      total: reportes.length,
      pendientes: reportes.filter(r => r.estado === 'pendiente').length,
      enRevision: reportes.filter(r => r.estado === 'en revisión').length,
      asignados: reportes.filter(r => r.estado === 'asignado').length,
      enProceso: reportes.filter(r => r.estado === 'en_proceso' || r.estado === 'en proceso').length,
      resueltos: reportes.filter(r => r.estado === 'completado' || r.estado === 'resuelto').length
    };
  }

  static obtenerReportesPorRango(reportes, diasAtras = 30) {
    const hoy = new Date();
    const fechaInicio = new Date(hoy);
    fechaInicio.setDate(hoy.getDate() - diasAtras);
    
    return reportes.filter(reporte => {
      const fechaReporte = this.parsearFecha(reporte.fecha);
      return fechaReporte >= fechaInicio && fechaReporte <= hoy;
    });
  }

  static obtenerTendencias(reportes, periodo = 'semana') {
    const grupos = {};
    
    reportes.forEach(reporte => {
      const fecha = this.parsearFecha(reporte.fecha);
      let clave;
      
      switch(periodo) {
        case 'dia':
          clave = fecha.toISOString().split('T')[0];
          break;
        case 'semana':
          const inicioSemana = new Date(fecha);
          inicioSemana.setDate(fecha.getDate() - fecha.getDay());
          clave = inicioSemana.toISOString().split('T')[0];
          break;
        case 'mes':
          clave = `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}`;
          break;
        default:
          clave = fecha.toISOString().split('T')[0];
      }
      
      if (!grupos[clave]) {
        grupos[clave] = {
          fecha: clave,
          total: 0,
          pendientes: 0,
          resueltos: 0,
          enProceso: 0
        };
      }
      
      grupos[clave].total++;
      
      switch(reporte.estado) {
        case 'pendiente':
          grupos[clave].pendientes++;
          break;
        case 'completado':
        case 'resuelto':
          grupos[clave].resueltos++;
          break;
        case 'en_proceso':
        case 'en proceso':
          grupos[clave].enProceso++;
          break;
      }
    });
    
    return Object.values(grupos).sort((a, b) => a.fecha.localeCompare(b.fecha));
  }

  /**
   * Análisis específico para reportes de basura acumulada
   */
  static analizarAcumulacion(reportes) {
    const zonas = {};
    
    reportes.forEach(reporte => {
      const zona = 'Sin especificar';
      
      if (!zonas[zona]) {
        zonas[zona] = {
          zona,
          total: 0,
          pendientes: 0,
          resueltos: 0,
          ultimoReporte: null
        };
      }
      
      zonas[zona].total++;
      
      if (reporte.estado === 'pendiente') {
        zonas[zona].pendientes++;
      } else if (reporte.estado === 'resuelto' || reporte.estado === 'completado') {
        zonas[zona].resueltos++;
      }
      
      const fechaReporte = this.parsearFecha(reporte.fecha);
      if (!zonas[zona].ultimoReporte || fechaReporte > zonas[zona].ultimoReporte) {
        zonas[zona].ultimoReporte = fechaReporte;
      }
    });
    
    return Object.values(zonas)
      .sort((a, b) => b.pendientes - a.pendientes)
      .map(zona => ({
        ...zona,
        porcentajeResolucion: zona.total > 0 ? ((zona.resueltos / zona.total) * 100).toFixed(1) : 0,
        diasSinReporte: zona.ultimoReporte ? Math.floor((new Date() - zona.ultimoReporte) / (1000 * 60 * 60 * 24)) : null
      }));
  }

  /**
   * Formatear fecha para mostrar
   */
  static formatearFecha(fechaData) {
    try {
      const fecha = this.parsearFecha(fechaData);
      
      if (fecha.getTime() === 0) {
        return 'Fecha no disponible';
      }
      
      return fecha.toLocaleDateString('es-MX', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      return 'Fecha no disponible';
    }
  }

  static formatearFechaCorta(fechaData) {
    try {
      const fecha = this.parsearFecha(fechaData);
      
      if (fecha.getTime() === 0) {
        return 'N/A';
      }
      
      return fecha.toLocaleDateString('es-MX', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      });
    } catch (e) {
      return 'N/A';
    }
  }

  static exportarCSV(reportes, nombreArchivo = 'reportes_basura') {
    try {
      const headers = [
        'Folio',
        'Fecha',
        'Estado', 
        'Dirección',
        'Brigada Asignada',
        'Fecha Resolución',
        'Comentarios'
      ];
      
      const csvContent = [
        headers.join(','),
        ...reportes.map(reporte => [
          reporte.folio || '',
          this.formatearFechaCorta(reporte.fecha),
          reporte.estado || 'pendiente',
          `"${(reporte.direccion || '').replace(/"/g, '""')}"`,
          reporte.brigadaAsignada?.nombre || '',
          reporte.fechaResolucion ? this.formatearFechaCorta(reporte.fechaResolucion) : '',
          `"${(reporte.comentario || '').replace(/"/g, '""')}"`
        ].join(','))
      ].join('\n');
      
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      
      link.setAttribute('href', url);
      link.setAttribute('download', `${nombreArchivo}_${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';
      
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: "Error al exportar los datos a CSV"
      };
    }
  }
}