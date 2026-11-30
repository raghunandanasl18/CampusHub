declare module 'pdfmake' {
  const PdfPrinter: any;
  export default PdfPrinter;
}

declare module 'pdfmake/interfaces' {
  export type TDocumentDefinitions = any;
  export type TableCell = any;
}
