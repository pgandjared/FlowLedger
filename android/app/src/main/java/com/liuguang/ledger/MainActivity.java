package com.liuguang.ledger;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(LedgerDatabasePlugin.class);
        registerPlugin(LedgerDocumentsPlugin.class);
        registerPlugin(LedgerAppearancePlugin.class);
        super.onCreate(savedInstanceState);
    }
}

