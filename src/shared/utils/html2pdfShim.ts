/**
 * Shim para html2pdf.js cuando el paquete no está instalado en el entorno.
 * Proporciona la interfaz encadenable mínima y abre la vista de impresión del navegador.
 */
export default function html2pdf() {
  const api = {
    set: () => api,
    from: () => api,
    save: async () => {
      if (typeof window !== 'undefined' && typeof window.print === 'function') {
        window.print();
      }
    },
  };
  return api;
}

