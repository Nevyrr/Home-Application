package com.davinhub.app;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import com.google.firebase.messaging.RemoteMessage;
import io.capawesome.capacitorjs.plugins.firebase.messaging.MessagingService;

public class MealMessagingService extends MessagingService {
    private static final String CHANNEL = "coco-meals";

    private PendingIntent action(String alert, String name) {
        Uri uri = Uri.parse("https://home-application.onrender.com/taco#meal/" + alert + "/" + name);
        Intent intent = new Intent(Intent.ACTION_VIEW, uri, this, MainActivity.class);
        return PendingIntent.getActivity(this, 0, intent, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    @Override
    public void onMessageReceived(@NonNull RemoteMessage message) {
        String taskKey = message.getData().get("taskKey");
        String voucherKey = message.getData().get("voucherKey");
        if (taskKey != null || voucherKey != null) {
            String channel = voucherKey != null ? "vouchers" : "tasks";
            if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) return;
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (Build.VERSION.SDK_INT >= 26) {
                manager.createNotificationChannel(new NotificationChannel(channel, voucherKey != null ? "Bons d’achat" : "Tâches", NotificationManager.IMPORTANCE_HIGH));
            }
            Intent open = new Intent(Intent.ACTION_VIEW, Uri.parse("https://home-application.onrender.com" + (voucherKey != null ? "/vouchers" : "/reminders")), this, MainActivity.class);
            manager.notify(voucherKey != null ? voucherKey : taskKey, 502, new NotificationCompat.Builder(this, channel)
                .setSmallIcon(R.drawable.ic_meal)
                .setContentTitle(message.getData().get("title"))
                .setContentText(message.getData().get("body"))
                .setContentIntent(PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT))
                .setAutoCancel(true).build());
            return;
        }
        String alert = message.getData().get("alertId");
        if (alert == null || !alert.matches("[a-f0-9-]{36}")) {
            super.onMessageReceived(message);
            return;
        }
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) return;
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 26) {
            manager.createNotificationChannel(new NotificationChannel(CHANNEL, "Repas de Taco", NotificationManager.IMPORTANCE_HIGH));
        }
        String body = message.getData().get("body");
        manager.notify(alert, 501, new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_meal)
            .setContentTitle("Repas de Taco")
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setContentIntent(action(alert, "open"))
            .setAutoCancel(true)
            .setTimeoutAfter(3600000)
            .addAction(0, "Repas donné", action(alert, "fed"))
            .addAction(0, "Dans 15 min", action(alert, "later"))
            .build());
    }
}
