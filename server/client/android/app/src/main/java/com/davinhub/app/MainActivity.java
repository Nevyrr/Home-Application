package com.davinhub.app;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private void dismissMeal(android.content.Intent intent) {
        if (intent.getData() == null) return;
        String fragment = intent.getData().getFragment();
        if (fragment != null && fragment.matches("meal/[a-f0-9-]{36}/(fed|later|open)")) {
            getSystemService(android.app.NotificationManager.class).cancel(fragment.split("/")[1], 501);
        }
    }

    @Override
    public void onCreate(android.os.Bundle state) {
        super.onCreate(state);
        dismissMeal(getIntent());
    }

    @Override
    public void onNewIntent(android.content.Intent intent) {
        // Capacitor forwards only ACTION_VIEW to appUrlOpen on warm starts.
        if (android.nfc.NfcAdapter.ACTION_NDEF_DISCOVERED.equals(intent.getAction())) {
            intent.setAction(android.content.Intent.ACTION_VIEW);
        }
        dismissMeal(intent);
        super.onNewIntent(intent);
    }
}
