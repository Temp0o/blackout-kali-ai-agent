import { contextBridge, ipcRenderer } from "electron";
import { IPC, type SystemInfo } from "../shared/ipc.js";

const api = {
  getSystemInfo: (): Promise<SystemInfo> => ipcRenderer.invoke(IPC.getSystemInfo),
};

export type BlackoutApi = typeof api;

contextBridge.exposeInMainWorld("blackout", api);
