package id.cgihomeschool.app;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        fitTextZoom();
    }

    @Override
    public void onResume() {
        super.onResume();
        fitTextZoom();
    }

    // The WebView follows the phone's font size setting. Large settings (130-200%)
    // blow the layout up and cut boxes off, so follow it only up to 115%.
    private void fitTextZoom() {
        if (getBridge() == null) return;
        WebView wv = getBridge().getWebView();
        if (wv == null) return;
        int scale = Math.round(getResources().getConfiguration().fontScale * 100f);
        wv.getSettings().setTextZoom(Math.max(100, Math.min(scale, 115)));
    }
}
