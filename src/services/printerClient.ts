export interface BlePrinterResult {
  ok: boolean;
  deviceName?: string;
  serviceUuid?: string;
  message: string;
}

const COMMON_THERMAL_BLE_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb', // Common BLE thermal printer service
  '0000ff00-0000-1000-8000-00805f9b34fb', // PeriPage / Cat printer GATT service
  '49535343-fe7d-4ae5-8fa9-9fafd205e455', // Microchip transparent UART
  '6e400001-b5a3-f393-e0a9-e50e24dcca9e', // Nordic UART service
];

export function isWebBluetoothSupported(): boolean {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
}

export async function connectBleThermalPrinter(): Promise<BlePrinterResult> {
  if (!isWebBluetoothSupported()) {
    return {
      ok: false,
      message:
        'Web Bluetooth is not supported in this browser. Many mini thermal printers use Bluetooth Classic SPP, which requires an OS driver or local bridge.',
    };
  }

  try {
    const nav = navigator as Navigator & {
      bluetooth: {
        requestDevice: (opts: {
          acceptAllDevices?: boolean;
          optionalServices?: string[];
        }) => Promise<{ name?: string; gatt?: { connect: () => Promise<unknown> } }>;
      };
    };

    const device = await nav.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: COMMON_THERMAL_BLE_SERVICES,
    });

    if (device.gatt) {
      await device.gatt.connect();
    }

    return {
      ok: true,
      deviceName: device.name || 'BLE Thermal Printer',
      serviceUuid: COMMON_THERMAL_BLE_SERVICES[0],
      message: `Connected to ${device.name || 'BLE device'} via Web Bluetooth GATT.`,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'Bluetooth pairing cancelled or printer uses Bluetooth Classic SPP instead of BLE.',
    };
  }
}
