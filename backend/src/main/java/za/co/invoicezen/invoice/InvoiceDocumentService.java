package za.co.invoicezen.invoice;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.*;
import org.springframework.stereotype.Service;
import za.co.invoicezen.auth.CurrentUser;

@Service
public class InvoiceDocumentService {
  private final InvoiceDocumentRepository documents;private final CurrentUser current;
  public InvoiceDocumentService(InvoiceDocumentRepository documents,CurrentUser current){this.documents=documents;this.current=current;}
  public InvoiceDocument issue(Invoice invoice){var existing=documents.findTopByInvoiceAndDocumentTypeOrderByVersionDesc(invoice,"INVOICE");if(existing.isPresent())return existing.get();try{var bytes=render(invoice);var document=new InvoiceDocument();document.invoice=invoice;document.content=bytes;document.sha256=HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));document.createdByUserId=current.get().userId;return documents.save(document);}catch(Exception failure){throw new IllegalStateException("Could not generate the immutable invoice PDF");}}
  public InvoiceDocument get(Invoice invoice){return documents.findTopByInvoiceAndDocumentTypeOrderByVersionDesc(invoice,"INVOICE").orElseGet(()->issue(invoice));}
  public byte[] preview(Invoice invoice){try{return render(invoice);}catch(IOException failure){throw new IllegalStateException("Could not generate the invoice PDF preview");}}
  private byte[] render(Invoice invoice)throws IOException{try(var pdf=new PDDocument();var output=new ByteArrayOutputStream()){var page=new PDPage(PDRectangle.A4);pdf.addPage(page);try(var stream=new PDPageContentStream(pdf,page)){float y=790;y=text(stream,new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD),18,55,y,invoice.companyNameSnapshot);y=text(stream,new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD),22,390,790,"INVOICE");y=text(stream,new PDType1Font(Standard14Fonts.FontName.HELVETICA),11,390,y,invoice.invoiceNumber);y-=18;y=text(stream,new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD),10,55,y,"BILL TO");y=text(stream,new PDType1Font(Standard14Fonts.FontName.HELVETICA),11,55,y,invoice.clientNameSnapshot);if(invoice.clientCompanySnapshot!=null)y=text(stream,new PDType1Font(Standard14Fonts.FontName.HELVETICA),10,55,y,invoice.clientCompanySnapshot);y-=18;y=text(stream,new PDType1Font(Standard14Fonts.FontName.HELVETICA),10,55,y,"Issued: "+invoice.issueDate+"    Due: "+invoice.dueDate);y-=18;for(var item:invoice.items){y=text(stream,new PDType1Font(Standard14Fonts.FontName.HELVETICA),10,55,y,safe(item.description,55));text(stream,new PDType1Font(Standard14Fonts.FontName.HELVETICA),10,430,y+14,item.quantity+" x "+item.unitPrice);text(stream,new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD),10,510,y+14,item.lineTotal.toString());}y-=15;y=text(stream,new PDType1Font(Standard14Fonts.FontName.HELVETICA),11,390,y,"Subtotal: "+invoice.currency+" "+invoice.subtotal);y=text(stream,new PDType1Font(Standard14Fonts.FontName.HELVETICA),11,390,y,"Discount: "+invoice.currency+" "+invoice.discount);y=text(stream,new PDType1Font(Standard14Fonts.FontName.HELVETICA),11,390,y,"Tax: "+invoice.currency+" "+invoice.taxAmount);text(stream,new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD),14,390,y,"Total: "+invoice.currency+" "+invoice.total);}pdf.save(output);return output.toByteArray();}}
  private float text(PDPageContentStream stream,PDFont font,float size,float x,float y,String value)throws IOException{stream.beginText();stream.setFont(font,size);stream.newLineAtOffset(x,y);stream.showText(safe(value,90));stream.endText();return y-14;}
  private String safe(String value,int limit){if(value==null)return "";var ascii=new String(value.getBytes(StandardCharsets.US_ASCII),StandardCharsets.US_ASCII).replace('?',' ');return ascii.length()>limit?ascii.substring(0,limit):ascii;}
}
