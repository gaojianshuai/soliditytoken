import fs from "fs";
import path from "path";

type DeploymentRecord = {
  network: string;
  chainId: string | number;
  kind: string;
  address: string;
  txHash?: string;
  meta?: Record<string, any>;
};

export function appendDeployment(record: DeploymentRecord) {
  const dataFile = path.join(__dirname, "..", "..", "api", "data", "launchpad-index.json");
  const dir = path.dirname(dataFile);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  let current: any = { deployments: [] };
  try {
    const raw = fs.readFileSync(dataFile, "utf8");
    current = JSON.parse(raw);
  } catch {
    current = { deployments: [] };
  }
  const list = Array.isArray(current.deployments) ? current.deployments : [];

  list.unshift({
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    ...record,
    createdAt: new Date().toISOString(),
  });

  current.deployments = list.slice(0, 500);
  fs.writeFileSync(dataFile, JSON.stringify(current, null, 2));
}

