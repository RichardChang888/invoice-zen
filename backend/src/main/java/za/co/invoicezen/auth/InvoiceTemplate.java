package za.co.invoicezen.auth;
import java.util.Set;
public final class InvoiceTemplate {private InvoiceTemplate(){}public static final Set<String> KEYS=Set.of("CLASSIC","MODERN","MINIMAL","BOLD","EXECUTIVE","EDITORIAL","COMPACT","STUDIO","LEDGER","NOIR");public static String valid(String value,String fallback){var key=value==null?fallback:value.toUpperCase();if(!KEYS.contains(key))throw new IllegalArgumentException("Unknown invoice template");return key;}}
