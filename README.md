# Moment Studio — Wireless Wedding Photo Booth System

Moment Studio is a locally hosted wedding photo booth application featuring a laptop control center (`PC`), a wireless smartphone shutter remote (`PHONE`), and a dedicated guest-facing HDMI monitor interface (`/display`), backed by an Express + Socket.IO server and local filesystem storage.

## Hardware Architecture

| Device | Role | Initial Hardware |
|---|---|---|
| Camera | Capture photographs | Laptop / USB Webcam (`MediaDevices API`) |
| Laptop | Main control center & local server | Windows PC |
| External Monitor | Guest-facing preview & countdown | HDMI Monitor (`/display`) |
| Smartphone | Wireless remote shutter & selector | Mobile Browser (`/phone`) |
| Printer | Print keepsake layouts | Simulated Thermal Printer (Modular BLE / USB ready) |

---

## Windows Installation & Running Commands

1. **Install Node.js (v20+ LTS)** if not already installed.
2. Open **Windows Terminal** or **PowerShell** in the project folder and install dependencies:
   ```powershell
   npm install
   ```
3. Start the local Moment Studio server (runs on port `3000`):
   ```powershell
   npm run dev
   ```
4. For production builds:
   ```powershell
   npm run build
   $env:NODE_ENV="production"; npm start
   ```

---

## Operating Guide

### 1. Start the Laptop Application
- Open `http://localhost:3000` on the laptop browser.
- Choose **PC** on the entry screen (or navigate directly to `/pc`).

### 2. Allow Webcam Access
- When prompted by Chrome or Edge, click **Allow** for Camera access.
- If permission was previously blocked, click the camera/lock icon in the browser address bar, allow the camera, and click **Reconnect Camera**.
- Supported webcam settings (resolution, frame rate, exposure, focus, white balance) appear automatically under **Settings → A. Camera**.

### 3. Open the External HDMI Monitor
- Click **External Monitor** in the top bar (or open `http://localhost:3000/display` in a new browser window).
- Drag that window onto your HDMI-connected monitor and click **Fullscreen** in the top-right corner.
- The PC status strip will automatically show `Monitor · Connected` via the live heartbeat.

### 4. Connect the Smartphone Remote
- Ensure the smartphone and laptop are on the **same local Wi-Fi network**.
- On the laptop, click **Pair Phone** in the top bar to display the QR code and 6-character pairing code.
- Scan the QR code with the phone camera, or open `http://<LAPTOP_LAN_IP>:3000/phone` in the mobile browser and enter the pairing code.
- If Windows Firewall prompts on first run, allow Node.js on **Private networks**.

### 5. Test the Simulated Printer
- By default, `PRINT_MODE` is set to **`GALLERY_ONLY`**, saving all originals and composed prints to disk without printing.
- To test the simulated printer queue:
  1. Open **Settings → E. Printer**.
  2. Keep **Simulated Thermal Printer** selected and click **Connect Printer**.
  3. Click **Test Print** to verify the queue, or switch **Print Mode** to **`LIVE`** to queue automatic print jobs after each session.
- **Physical Printer Notes**: Mini printers using Bluetooth Low Energy (BLE GATT) can be paired via **Pair BLE Printer** in Chrome/Edge. Mini printers using **Bluetooth Classic SPP** require pairing in Windows Bluetooth settings and connecting through a local OS print spooler or serial bridge implementing `PrinterAdapter`.

### 6. Find Saved Photographs
- Every session is saved automatically under:
  ```text
  ./storage/sessions/session_<timestamp>_<id>/
    ├── metadata.json
    ├── originals/     (unmodified webcam captures)
    ├── processed/     (filter-graded individual frames)
    └── final/         (composed wedding layout PNG)
  ```
- You can also browse, preview, download, and delete sessions inside the **Gallery** tab.
