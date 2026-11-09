// Shared simulated network rules. No real network or firewall calls.
export const ATTACKER_IP = "185.220.101.7";
export const LAB_IP = "10.0.0.23";
export const GATEWAY_IP = "10.0.0.1";
export const isIPv4 = (ip: string) => /^(\d{1,3}\.){3}\d{1,3}$/.test(ip) && ip.split(".").every((part) => Number(part) <= 255);
export type Firewall = { inbound: string[]; outbound: string[] };
export const isContained = (firewall: Firewall, ip: string) => firewall.inbound.includes(ip) && firewall.outbound.includes(ip);