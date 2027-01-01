package io.github.knaka94.darkslide;

import android.hardware.usb.UsbConstants;
import android.hardware.usb.UsbDevice;
import android.hardware.usb.UsbInterface;
import android.hardware.usb.UsbDeviceConnection;
import android.hardware.usb.UsbManager;
import android.mtp.MtpConstants;
import android.mtp.MtpDevice;
import android.mtp.MtpDeviceInfo;
import android.mtp.MtpObjectInfo;
import android.os.ParcelFileDescriptor;
import java.io.File;
import java.io.IOException;
import java.util.Arrays;

/** A camera, through Android's own PTP and MTP support. */
final class MtpPort implements CameraSource.Port {
    private final MtpDevice mtp;

    MtpPort(UsbManager usb, UsbDevice device) throws IOException {
        UsbDeviceConnection wire = usb.openDevice(device);
        if (wire == null) throw new IOException("The camera did not answer. Switch it off and on, then connect it again.");
        mtp = new MtpDevice(device);
        if (!mtp.open(wire)) {                  // this also closes the connection when it goes wrong
            wire.close();
            throw new IOException("The camera did not answer. Another app may be using it. Close that app, or connect the camera again.");
        }
    }

    static boolean isCamera(UsbDevice d) {
        for (int i = 0; i < d.getInterfaceCount(); i++) {
            UsbInterface f = d.getInterface(i);
            if (f.getInterfaceClass() == UsbConstants.USB_CLASS_STILL_IMAGE && f.getInterfaceSubclass() == 1 && f.getInterfaceProtocol() == 1) return true;
        }
        return false;
    }

    public int[] storages() { return mtp.getStorageIds(); }
    public int[] children(int storage, int parent) { return mtp.getObjectHandles(storage, 0, parent); }

    public CameraSource.Item info(int handle) {
        MtpObjectInfo m = mtp.getObjectInfo(handle);
        if (m == null) return null;
        CameraSource.Item i = new CameraSource.Item();
        i.name = m.getName();
        i.storage = m.getStorageId();
        i.parent = m.getParent();
        i.size = m.getCompressedSizeLong();
        i.taken = m.getDateCreated() > 0 ? m.getDateCreated() : m.getDateModified();
        i.folder = m.getFormat() == MtpConstants.FORMAT_ASSOCIATION;
        i.locked = m.getProtectionStatus() != MtpConstants.PROTECTION_STATUS_NONE;
        i.width = m.getImagePixWidth();
        i.height = m.getImagePixHeight();
        return i;
    }

    public byte[] part(int handle, long offset, int size) {
        byte[] b = new byte[size];
        try {
            long n = mtp.getPartialObject(handle, offset, size, b);
            return n <= 0 ? null : n == size ? b : Arrays.copyOf(b, (int) Math.min(n, size));
        } catch (IOException e) { return null; }
    }

    public byte[] thumb(int handle) { return mtp.getThumbnail(handle); }

    public boolean fetch(int handle, File to) {
        try (ParcelFileDescriptor out = ParcelFileDescriptor.open(to, ParcelFileDescriptor.MODE_CREATE | ParcelFileDescriptor.MODE_TRUNCATE | ParcelFileDescriptor.MODE_READ_WRITE)) {
            return mtp.importFile(handle, out);
        } catch (IOException e) { return false; }
    }

    public boolean canDelete() {
        MtpDeviceInfo about = mtp.getDeviceInfo();
        int[] can = about == null ? null : about.getOperationsSupported();
        if (can == null || can.length == 0) return true;        // it did not say
        for (int c : can) if (c == MtpConstants.OPERATION_DELETE_OBJECT) return true;
        return false;
    }

    public boolean delete(int handle) { return mtp.deleteObject(handle); }
    public void close() { mtp.close(); }
}
