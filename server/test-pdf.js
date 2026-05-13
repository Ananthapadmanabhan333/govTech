const PdfPrinter = require('pdfmake/js/printer').default;
const fonts = {
    Roboto: {
        normal: 'Helvetica',
        bold: 'Helvetica-Bold',
        italics: 'Helvetica-Oblique',
        bolditalics: 'Helvetica-BoldOblique'
    }
};
try {
    const printer = new PdfPrinter(fonts);
    console.log('✓ PdfPrinter instantiated successfully');
} catch (err) {
    console.error('✗ Failed to instantiate PdfPrinter:', err.message);
}
