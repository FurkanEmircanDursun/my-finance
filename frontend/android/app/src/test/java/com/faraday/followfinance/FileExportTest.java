package com.faraday.followfinance;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertThrows;
import static org.junit.Assert.assertTrue;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.junit.Test;

public class FileExportTest {
    @Test
    public void acceptsBasenamesAndRejectsPathsAndControlCharacters() {
        assertTrue(FileExport.isSafeName("neta-yedek-2026-12-06.json"));
        assertTrue(FileExport.isSafeName("Örnek harcama.csv"));
        for (String invalid : new String[] { null, "", ".", "..", "../neta.json", "..\\neta.json",
            "content://provider/neta.json", "neta\n.json", "neta.json ", "neta." }) {
            assertFalse(invalid, FileExport.isSafeName(invalid));
        }
    }

    @Test
    public void writesUtf8AndClosesTheSelectedOutput() throws Exception {
        class CloseTrackingOutput extends ByteArrayOutputStream {
            boolean closed;

            @Override
            public void close() {
                closed = true;
            }
        }
        CloseTrackingOutput output = new CloseTrackingOutput();
        String text = "{\"açıklama\":\"Örnek işlem ₺47\"}";
        FileExport.writeUtf8(output, text);
        assertArrayEquals(text.getBytes(StandardCharsets.UTF_8), output.toByteArray());
        assertTrue(output.closed);
    }

    @Test
    public void rejectsUnopenedOutputAndPropagatesCloseFailures() {
        assertThrows(IOException.class, () -> FileExport.writeUtf8(null, "örnek"));
        ByteArrayOutputStream output = new ByteArrayOutputStream() {
            @Override
            public void close() throws IOException {
                throw new IOException("provider could not finish the write");
            }
        };
        assertThrows(IOException.class, () -> FileExport.writeUtf8(output, "örnek"));
    }
}
