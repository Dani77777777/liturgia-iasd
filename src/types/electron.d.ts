/** API exposed by the desktop app's preload (undefined in a normal browser). */
interface ElectronBridge {
  setIgreja?: (igrejaId: number) => void;
}

interface Window {
  electron?: ElectronBridge;
}
