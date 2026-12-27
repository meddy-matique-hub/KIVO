package com.kivo.caisse;

import android.Manifest;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothSocket;
import android.content.pm.PackageManager;
import android.os.Build;
import android.util.Base64;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.OutputStream;
import java.util.Set;
import java.util.UUID;

/**
 * KIVO Caisse — Plugin natif Capacitor pour imprimantes thermiques Bluetooth Classic (SPP RFCOMM)
 * Compatible mini-imprimantes 58 mm / 80 mm (Xprinter, Sunmi, Gprinter, Hoin, Rongta, Zjiang, etc.).
 */
@CapacitorPlugin(
    name = "KivoThermalPrinter",
    permissions = {
        @Permission(
            alias = "bluetooth",
            strings = {
                Manifest.permission.BLUETOOTH,
                Manifest.permission.BLUETOOTH_ADMIN,
                Manifest.permission.BLUETOOTH_CONNECT,
                Manifest.permission.BLUETOOTH_SCAN
            }
        )
    }
)
public class KivoThermalPrinterPlugin extends Plugin {
    private static final UUID SPP_UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");

    private boolean hasBluetoothConnectPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true;
        return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.BLUETOOTH_CONNECT)
            == PackageManager.PERMISSION_GRANTED;
    }

    @PluginMethod
    public void listPrinters(PluginCall call) {
        if (!hasBluetoothConnectPermission()) {
            requestPermissionForAlias("bluetooth", call, "bluetoothPermsCallback");
            return;
        }
        try {
            BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter();
            if (adapter == null) {
                call.reject("Bluetooth non supporté sur cet appareil.");
                return;
            }
            Set<BluetoothDevice> bonded = adapter.getBondedDevices();
            JSArray arr = new JSArray();
            if (bonded != null) {
                for (BluetoothDevice dev : bonded) {
                    JSObject item = new JSObject();
                    item.put("name", dev.getName() != null ? dev.getName() : "Imprimante Bluetooth");
                    item.put("address", dev.getAddress());
                    arr.put(item);
                }
            }
            JSObject out = new JSObject();
            out.put("printers", arr);
            call.resolve(out);
        } catch (SecurityException se) {
            call.reject("Permission Bluetooth refusée : " + se.getMessage());
        } catch (Exception ex) {
            call.reject("Erreur lecture imprimantes : " + ex.getMessage());
        }
    }

    @PluginMethod
    public void printBytes(PluginCall call) {
        if (!hasBluetoothConnectPermission()) {
            requestPermissionForAlias("bluetooth", call, "bluetoothPermsCallback");
            return;
        }
        final String targetAddress = call.getString("address", "");
        final String dataBase64 = call.getString("dataBase64", "");
        if (dataBase64 == null || dataBase64.isEmpty()) {
            call.reject("Aucune donnée ESC/POS fournie.");
            return;
        }

        getBridge().execute(() -> {
            BluetoothSocket socket = null;
            try {
                BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter();
                if (adapter == null || !adapter.isEnabled()) {
                    call.reject("Activez le Bluetooth Android puis appairez votre imprimante.");
                    return;
                }
                BluetoothDevice target = null;
                Set<BluetoothDevice> bonded = adapter.getBondedDevices();
                if (bonded != null) {
                    for (BluetoothDevice dev : bonded) {
                        if (targetAddress != null && !targetAddress.isEmpty() && targetAddress.equalsIgnoreCase(dev.getAddress())) {
                            target = dev;
                            break;
                        }
                    }
                    if (target == null && !bonded.isEmpty()) {
                        // Priorité aux imprimantes courantes sinon premier périphérique appairé
                        for (BluetoothDevice dev : bonded) {
                            String n = dev.getName() != null ? dev.getName().toLowerCase() : "";
                            if (n.contains("print") || n.contains("pos") || n.contains("mpt") || n.contains("rpp") || n.contains("xp-") || n.contains("hoin") || n.contains("sunmi") || n.contains("inner")) {
                                target = dev;
                                break;
                            }
                        }
                        if (target == null) target = bonded.iterator().next();
                    }
                }
                if (target == null) {
                    call.reject("Aucune imprimante Bluetooth appairée dans les paramètres Android.");
                    return;
                }
                adapter.cancelDiscovery();
                socket = target.createRfcommSocketToServiceRecord(SPP_UUID);
                socket.connect();
                byte[] raw = Base64.decode(dataBase64, Base64.DEFAULT);
                OutputStream os = socket.getOutputStream();
                os.write(raw);
                os.flush();
                Thread.sleep(250);

                JSObject ok = new JSObject();
                ok.put("printed", true);
                ok.put("address", target.getAddress());
                ok.put("name", target.getName());
                call.resolve(ok);
            } catch (Exception ex) {
                call.reject("Impression Bluetooth échouée : " + ex.getMessage());
            } finally {
                if (socket != null) {
                    try { socket.close(); } catch (Exception ignored) {}
                }
            }
        });
    }

    @PermissionCallback
    private void bluetoothPermsCallback(PluginCall call) {
        if (getPermissionState("bluetooth") == PermissionState.GRANTED || hasBluetoothConnectPermission()) {
            if ("listPrinters".equals(call.getMethodName())) listPrinters(call);
            else printBytes(call);
        } else {
            call.reject("Permission Bluetooth requise pour imprimer le ticket.");
        }
    }
}
