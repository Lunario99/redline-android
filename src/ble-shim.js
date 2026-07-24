// Redline — native shell bridge (bundled to www/native-ble.js).
// Exposes window.RedlineBLE (heart-rate) and window.RedlineNative (file save),
// and wires the Android hardware back button. In a plain browser everything is
// gated off (isNative === false) so the web build keeps its Web Bluetooth /
// blob-download fallbacks.
import { Capacitor } from '@capacitor/core';
import { BleClient, numberToUUID } from '@capacitor-community/bluetooth-le';
import { App } from '@capacitor/app';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

var HR_SERVICE = numberToUUID(0x180d);
var HR_MEAS = numberToUUID(0x2a37);
var BATTERY_SERVICE = numberToUUID(0x180f);

var isNative = !!(Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
var currentId = null;

/* ---------- heart rate (standard BLE Heart Rate service) ---------- */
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

/* ---------- native file save (grocery list / data backup) ---------- */
// Writes the text to app cache and opens the Android share sheet ("Save to
// Files", Drive, etc.). Resolves false if the user dismisses the sheet.
async function saveText(filename, text) {
  var res = await Filesystem.writeFile({
    path: filename,
    data: text,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
  });
  try {
    await Share.share({ title: filename, url: res.uri, dialogTitle: 'Save or share ' + filename });
  } catch (e) {
    return false; // share sheet dismissed — file is still cached, not an error
  }
  return true;
}

if (isNative) {
  window.RedlineNative = { saveText: saveText };

  /* ---------- Android hardware back button ---------- */
  // Close the top-most visible overlay if one is open (via its own close/minimise
  // control so the app's save-on-close logic still runs); otherwise fall back to
  // the Train tab, and only exit from there.
  App.addListener('backButton', function () {
    var overlays = document.querySelectorAll('#overlays > .overlay:not([hidden])');
    if (overlays.length) {
      var top = overlays[overlays.length - 1];
      var btn = top.querySelector('[data-close]') || top.querySelector('[data-min]');
      if (btn) { btn.click(); } else { top.remove(); }
      return;
    }
    var active = document.querySelector('.tab.active');
    if (active && active.getAttribute('data-tab') !== 'train') {
      var train = document.querySelector('.tab[data-tab="train"]');
      if (train) { train.click(); return; }
    }
    App.exitApp();
  });
}
