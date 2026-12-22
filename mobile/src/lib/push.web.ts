// Les notifications n'existent que dans l'application installée sur un téléphone.
export type PushState = "on" | "off" | "refused" | "unavailable";
export const pushState = async (): Promise<PushState> => "unavailable";
export const turnOn = async (_token: string): Promise<PushState> => "unavailable";
export const turnOff = async (_token: string) => {};
export const keepRegistered = async (_token: string) => {};
