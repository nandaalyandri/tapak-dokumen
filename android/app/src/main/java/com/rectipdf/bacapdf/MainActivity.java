package com.rectipdf.bacapdf;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(DocFilePlugin.class); // berkas dari "Buka dengan" / "Bagikan ke"
        super.onCreate(savedInstanceState);
    }
}
