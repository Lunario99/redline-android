// Redline — native Bluetooth heart-rate shim.
// Bundled to www/native-ble.js and exposed as window.RedlineBLE.
// Standard BLE Heart Rate service (0x180D) / measurement char (0x2A37) — the
// same service the web build used via Web Bluetooth, so the app's parseHR()
// (a DataView reader) works unchanged on the value delivered here.
import { Capacitor } from '@capacitor/core';
import { BleClient, numberToUUID } from '@capacitor-community/bluetooth-le';

var HR_SERVICE = numberToUUID(0x180d);
var HR_MEAS = numberToUUID(0x2a37);
var BATTERY_SERVICE = numberToUUID(0x180f);

var isNative = !!(Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
var currentId = null;

// onHr(dataView), onDisconnect(), onName(string) -> resolves with device name
async function connect(onHr, onDisconnect, onName) {
  await BleClient.initialize({ androidNeverForLocation: true });
  var device = await BleClient.requestDevice({
    services: [HR_SERVICE],
    optionalServices: [BATTERY_SERVICE],
  });
  currentId = device.deviceId;
  await BleClient.connect(device.deviceId, function () {
    currentId = null;
    if (onDisconnect) onDisconnect();
  });
  var name = device.name || 'Strap';
  if (onName) onName(name);
  await BleClient.startNotifications(device.deviceId, HR_SERVICE, HR_MEAS, function (value) {
    // `value` is a DataView, exactly what the original characteristicvaluechanged handler received.
    if (onHr) onHr(value);
  });
  return name;
}

async function disconnect() {
  if (!currentId) return;
  var id = currentId;
  currentId = null;
  try { await BleClient.stopNotifications(id, HR_SERVICE, HR_MEAS); } catch (e) {}
  try { await BleClient.disconnect(id); } catch (e) {}
}

window.RedlineBLE = { connect: connect, disconnect: disconnect, isNative: isNative };
