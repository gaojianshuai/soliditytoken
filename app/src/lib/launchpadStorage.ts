/**
 * Launchpad 本地存储工具
 * 负责记录：已发布资产列表 & 操作历史（部署、转账、设置价格等）
 *
 * 数据只保存在浏览器 localStorage 中，不会上链。
 */

export type AssetKind = "ERC20" | "ERC721" | "ERC1155" | "Custom";

export interface LaunchpadAsset {
  id: string;
  kind: AssetKind;
  address: `0x${string}`;
  name?: string;
  symbol?: string;
  chainId: number;
  networkKey: string;
  txHash?: `0x${string}`;
  createdAt: string; // ISO
}

export type ActivityKind =
  | "DEPLOY_ERC20"
  | "DEPLOY_ERC721"
  | "DEPLOY_ERC1155"
  | "DEPLOY_CUSTOM"
  | "TRANSFER"
  | "SET_PRICE";

export interface LaunchpadActivity {
  id: string;
  kind: ActivityKind;
  chainId: number;
  networkKey: string;
  txHash?: `0x${string}`;
  assetAddress?: `0x${string}`;
  assetKind?: AssetKind;
  summary: string;
  createdAt: string; // ISO
}

interface StorageShape {
  assets: Record<string, LaunchpadAsset[]>; // key: `${chainId}:${account}`
  activities: Record<string, LaunchpadActivity[]>; // key: `${chainId}:${account}`
}

const STORAGE_KEY = "launchpad_storage_v1";

function safeParseStorage(): StorageShape {
  if (typeof window === "undefined") {
    return { assets: {}, activities: {} };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { assets: {}, activities: {} };
    const parsed = JSON.parse(raw);
    return {
      assets: parsed.assets ?? {},
      activities: parsed.activities ?? {},
    };
  } catch {
    return { assets: {}, activities: {} };
  }
}

function saveStorage(data: StorageShape) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function makeKey(chainId: number, account: `0x${string}`): string {
  return `${chainId}:${account.toLowerCase()}`;
}

export function addAsset(params: {
  account: `0x${string}`;
  chainId: number;
  networkKey: string;
  kind: AssetKind;
  address: `0x${string}`;
  name?: string;
  symbol?: string;
  txHash?: `0x${string}`;
}) {
  const store = safeParseStorage();
  const key = makeKey(params.chainId, params.account);
  const list = store.assets[key] ?? [];

  // 如果已经存在同地址的资产，就不重复添加
  if (!list.some((a) => a.address.toLowerCase() === params.address.toLowerCase())) {
    const asset: LaunchpadAsset = {
      id: `${Date.now()}-${params.address}`,
      kind: params.kind,
      address: params.address,
      name: params.name,
      symbol: params.symbol,
      chainId: params.chainId,
      networkKey: params.networkKey,
      txHash: params.txHash,
      createdAt: new Date().toISOString(),
    };
    store.assets[key] = [asset, ...list].slice(0, 100); // 最多保留 100 条
    saveStorage(store);
  }
}

export function getAssets(chainId: number, account: `0x${string}`): LaunchpadAsset[] {
  const store = safeParseStorage();
  const key = makeKey(chainId, account);
  return store.assets[key] ?? [];
}

export function addActivity(params: {
  account: `0x${string}`;
  chainId: number;
  networkKey: string;
  kind: ActivityKind;
  txHash?: `0x${string}`;
  assetAddress?: `0x${string}`;
  assetKind?: AssetKind;
  summary: string;
}) {
  const store = safeParseStorage();
  const key = makeKey(params.chainId, params.account);
  const list = store.activities[key] ?? [];

  const activity: LaunchpadActivity = {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    kind: params.kind,
    chainId: params.chainId,
    networkKey: params.networkKey,
    txHash: params.txHash,
    assetAddress: params.assetAddress,
    assetKind: params.assetKind,
    summary: params.summary,
    createdAt: new Date().toISOString(),
  };

  store.activities[key] = [activity, ...list].slice(0, 200); // 最多保留 200 条
  saveStorage(store);
}

export function getActivities(chainId: number, account: `0x${string}`): LaunchpadActivity[] {
  const store = safeParseStorage();
  const key = makeKey(chainId, account);
  return store.activities[key] ?? [];
}

// 供“代币浏览器 / 项目展示”使用的聚合读取
export function getAllAssetsForExplorer(): Array<{
  key: string;
  assets: LaunchpadAsset[];
}> {
  const store = safeParseStorage();
  return Object.entries(store.assets).map(([key, assets]) => ({
    key,
    assets,
  }));
}

export function getAllActivitiesForExplorer(): Array<{
  key: string;
  activities: LaunchpadActivity[];
}> {
  const store = safeParseStorage();
  return Object.entries(store.activities).map(([key, activities]) => ({
    key,
    activities,
  }));
}
