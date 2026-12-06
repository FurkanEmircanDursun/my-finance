package com.faraday.followfinance;

import java.io.IOException;
import java.io.OutputStream;
import java.io.OutputStreamWriter;
import java.io.Writer;
import java.nio.charset.StandardCharsets;
import java.util.regex.Pattern;

final class FileExport {
    private static final Pattern BASENAME = Pattern.compile("[\\p{L}\\p{N}][\\p{L}\\p{N} ._-]{0,119}");

    private FileExport() {}

    static boolean isSafeName(String filename) {
        return filename != null && BASENAME.matcher(filename).matches()
            && !filename.endsWith(" ") && !filename.endsWith(".");
    }

    static void writeUtf8(OutputStream output, String text) throws IOException {
        if (output == null) throw new IOException("Document stream unavailable");
        try (Writer writer = new OutputStreamWriter(output, StandardCharsets.UTF_8)) {
            writer.write(text);
        }
    }
}
