# 🚀 超级简化版 - 3步发布代币

## ✅ 只需要配置私钥，然后运行脚本即可！

---

## 🎯 两种方式任选其一

### 方式一：交互式脚本（推荐新手）
运行脚本后，按提示输入代币信息，适合不熟悉代码的用户。

### 方式二：代码配置版（最快）
直接修改脚本中的配置，然后运行，适合熟悉代码的用户。

---

---

## 📝 第一步：配置私钥

在 `hardhat` 目录下创建 `.env` 文件，只需要填一行：

```bash
cd hardhat
```

创建 `.env` 文件（复制 `.env.simple` 或直接新建）：

```bash
PRIVATE_KEY=0x你的钱包私钥
```

**就这么简单！** 只需要这一行配置。

> 💡 **提示**：
> - 建议用测试钱包，不要用主钱包
> - 如果要用测试网，还需要配置 RPC URL（见下方）

---

---

## 🎯 第二步：选择网络并运行脚本

### 方式一：交互式脚本（推荐）

运行脚本后，会提示你输入代币信息：

```bash
cd hardhat
npx hardhat run scripts/deployToken.ts --network sepolia
```

然后按提示输入：
- 代币名称
- 代币符号
- 小数位数
- 初始发行量

### 方式二：代码配置版（最快）

**1. 编辑脚本文件** `hardhat/scripts/deployTokenSimple.ts`：

找到 `TOKEN_CONFIG` 部分，修改为你想要的参数：

```ts
const TOKEN_CONFIG = {
  name: "My Awesome Token",        // 改成你的代币名称
  symbol: "MAT",                   // 改成你的代币符号
  decimals: 18,                    // 小数位数（通常18）
  initialSupply: "1000000",        // 发行量（不含小数位）
};
```

**2. 运行脚本**：

```bash
cd hardhat
npx hardhat run scripts/deployTokenSimple.ts --network sepolia
```

**就这么简单！** 脚本会自动使用你配置的参数部署代币。

---

## 🌐 选择网络

### 选项 A：本地测试网络（最简单，无需 RPC）

**1. 启动本地节点**（第一个终端）：
```bash
cd hardhat
npx hardhat node
```

**2. 运行部署脚本**（第二个终端）：
```bash
cd hardhat
npx hardhat run scripts/deployToken.ts --network localhost
```

然后按提示输入代币信息即可！

---

### 选项 B：Sepolia 测试网（真实测试网）

**1. 配置 RPC**（在 `.env` 文件中添加）：
```bash
PRIVATE_KEY=0x你的私钥
SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/YOUR_INFURA_KEY
```

**2. 运行脚本**：
```bash
cd hardhat
npx hardhat run scripts/deployToken.ts --network sepolia
```

按提示输入代币信息，脚本会自动部署！

---

### 选项 C：以太坊主网（真实主网）

**1. 配置 RPC**（在 `.env` 文件中添加）：
```bash
PRIVATE_KEY=0x你的私钥
MAINNET_RPC_URL=https://mainnet.infura.io/v3/YOUR_INFURA_KEY
```

**2. 运行脚本**：
```bash
cd hardhat
npx hardhat run scripts/deployToken.ts --network mainnet
```

⚠️ **警告**：主网需要真实 ETH，请谨慎操作！

---

---

## 🎨 第三步：部署代币

### 如果使用交互式脚本（方式一）

运行脚本后，会看到交互式提示：

```
🚀 ========================================
   一键代币部署工具 - 超级简化版
========================================

📋 当前配置：
   部署账户: 0x...
   网络: sepolia (Chain ID: 11155111)
   账户余额: 0.5 ETH

📝 请输入代币信息：

代币名称 (Name): My Awesome Token
代币符号 (Symbol): MAT
小数位数 (Decimals，默认18): 18
初始发行量 (不含小数位，例如输入 1000000 表示 1,000,000 个代币): 1000000

📊 代币信息确认：
   名称: My Awesome Token
   符号: MAT
   小数位: 18
   发行量: 1000000 (实际: 1000000 * 10^18)

确认部署？(y/n): y

⏳ 正在部署代币合约...
⏳ 等待交易确认...

✅ ========================================
   部署成功！
========================================

📍 合约地址：
   0x1234567890abcdef...

🔗 交易哈希：
   0xabcdef1234567890...

🌐 在 Sepolia Etherscan 查看：
   https://sepolia.etherscan.io/token/0x1234567890abcdef...
   https://sepolia.etherscan.io/tx/0xabcdef1234567890...

🎉 代币部署完成！你现在可以在钱包中添加这个代币了。
```

**就这么简单！** 脚本会自动：
- ✅ 部署代币合约
- ✅ 验证代币信息
- ✅ 显示合约地址和浏览器链接
- ✅ 确认你的代币余额

### 如果使用代码配置版（方式二）

脚本会自动使用你配置的参数，直接部署，无需输入！

---

## 📋 完整示例

### 本地测试完整流程：

```bash
# 终端1：启动本地节点
cd hardhat
npx hardhat node

# 终端2：部署代币
cd hardhat
# 确保 .env 文件中有 PRIVATE_KEY
npx hardhat run scripts/deployToken.ts --network localhost
```

然后按提示输入：
- 代币名称：`Galaxy Token`
- 符号：`GAL`
- 小数位：`18`（直接回车用默认值）
- 发行量：`1000000`

输入 `y` 确认，等待几秒，代币就部署好了！

---

## ❓ 常见问题

**Q: 如何获取 Sepolia 测试 ETH？**
A: 访问 https://sepoliafaucet.com 或 https://faucet.quicknode.com/ethereum/sepolia

**Q: 如何获取 Infura RPC URL？**
A: 
1. 访问 https://infura.io 注册账号
2. 创建新项目
3. 复制项目的 RPC URL（选择 Sepolia 或 Mainnet）

**Q: 私钥安全吗？**
A: 
- `.env` 文件已经在 `.gitignore` 中，不会被提交到 Git
- 建议使用专门的测试钱包，不要用主钱包
- 不要分享你的私钥给任何人

**Q: 部署后如何添加到钱包？**
A: 
- MetaMask：账户 → 导入代币 → 粘贴合约地址
- 代币会自动显示余额

---

## 🎉 完成！

就这么简单！**只需要配置私钥，运行脚本，按提示输入信息，代币就部署好了！**

不需要：
- ❌ 部署工厂合约
- ❌ 配置前端地址
- ❌ 连接钱包
- ❌ 复杂的网络配置

只需要：
- ✅ 配置私钥
- ✅ 运行脚本
- ✅ 输入代币信息

**3步搞定！** 🚀
