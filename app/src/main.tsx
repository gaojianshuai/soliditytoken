import React from "react";
import ReactDOM from "react-dom/client";
import { WagmiConfig } from "wagmi";
import {
  RainbowKitProvider,
  getDefaultConfig,
  darkTheme,
} from "@rainbow-me/rainbowkit";
import { mainnet, sepolia } from "wagmi/chains";
import "@rainbow-me/rainbowkit/styles.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import App from "./App";
import "./styles.css";

const queryClient = new QueryClient();

// 使用 RainbowKit 官方推荐方式生成 wagmi 配置
const wagmiConfig = getDefaultConfig({
  appName: "Pro Token Launchpad",
  projectId: "YOUR_WALLETCONNECT_PROJECT_ID", // TODO: 换成你自己的 WalletConnect Project ID
  chains: [mainnet, sepolia],
});

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <WagmiConfig config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider
          theme={darkTheme({
            accentColor: "#38bdf8",
            accentColorForeground: "#0b1120",
            borderRadius: "medium",
            fontStack: "system",
          })}
          modalSize="wide"
        >
          <App />
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiConfig>
  </React.StrictMode>
);


