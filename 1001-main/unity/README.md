# DON'T LOOK BEHIND — Unity C# 3D Codebase

এই ফোল্ডারে **DON'T LOOK BEHIND**-এর সকল **3D এবং মাল্টিপ্লেয়ার সিস্টেমের সম্পূর্ণ C# (Unity) স্ক্রিপ্ট** তৈরি করে রাখা হয়েছে।

> **গুরুত্বপূর্ণ নোট:** ওয়েব ব্রাউজারে (`React + Vite + Node.js`) C# সরাসরি চালানো যায় না, তাই আপনার লাইভ ওয়েব প্রিভিউটি **Three.js + TypeScript**-এ সম্পূর্ণ চালু রাখা হয়েছে। এই C# স্ক্রিপ্টগুলো **Unity 2022.3 LTS / Unity 6**-এ ওপেন করে নেটিভ **Android APK** বা **Windows EXE** বিল্ড করার জন্য প্রস্তুত।

## C# স্ক্রিপ্টগুলোর তালিকা (`Assets/Scripts/`)

| ফাইল | কাজ |
|---|---|
| `Core/GameTypes.cs` | সকল ৪টি ক্যারেক্টার (`vex`, `mara`, `kael`, `dante`), ১০টি অস্ত্র, Enemy State, Squad Room DTO, এবং Diamond Extraction receipt টাইপ |
| `Core/GraphicsAndSettingsManager.cs` | `Low / Medium / High / Ultra` গ্রাফিক্স কোয়ালিটি এবং `30 / 45 / 60 / Unlimited` FPS Cap (Android ব্যাটারি সেভিংসহ) |
| `World/BangladeshWorldBuilder.cs` | বাংলাদেশের lat/lon প্রজেকশন, ৫টি ব্রিজ (পদ্মা ব্রিজ steel-truss সহ), টেরেইন হাইট এবং Day/Dusk/Dawn/Night/Storm ওয়েদার |
| `Lobby/SquadLobbyPodium.cs` | পদ্মা নদীর পাড়ে Free Fire-স্টাইল **4-Slot Squad Podium** (শুধু আসল সংযুক্ত প্লেয়ার দেখায়, খালি স্লটে কোনো ফেক বট নেই) |
| `Player/SurvivorController.cs` | 3rd/1st Person ক্যামেরা, মুভমেন্ট, স্ট্যামিনা, ক্রাউচ, স্প্রিন্ট, ফ্ল্যাশলাইট, রিলোড, ADS, রেইকাস্ট হেডশট/অ্যান্টি-ঘোস্ট ড্যামেজ ও মোবাইল টাচ হুক |
| `AI/HorrorEnemyAI.cs` | Patrol, Search, Chase, Attack, Stunned ও Dead FSM (Ancient Demon ও Mutated Experiment বসসহ) |
| `Network/SquadNetworkClient.cs` | সরাসরি এই প্রজেক্টের **Node.js `/ws` সার্ভার** ও `/api/extraction/settle` এন্ডপয়েন্টে যুক্ত হওয়া রিয়েল C# WebSocket ক্লায়েন্ট |

## Unity-তে ব্যবহার করার নিয়ম

1. **Unity Hub** থেকে **Unity 2022.3 LTS** বা **Unity 6** (URP 3D টেমপ্লেট) ওপেন করুন।
2. `unity/Assets/Scripts/` ফোল্ডারটি আপনার Unity প্রজেক্টের `Assets/Scripts/`-এ কপি করুন।
3. `SquadNetworkClient` কম্পোনেন্টের `wsUrl` এবং `httpBaseUrl`-এ আপনার লাইভ Node.js সার্ভার URL দিন।
4. **Android APK** বিল্ড করতে `Build Settings -> Android` সিলেক্ট করে `Switch Platform -> Build` দিন (এই ওয়েব এনভায়রনমেন্টে .NET বা Unity Editor ইনস্টল নেই, তাই এখান থেকে সরাসরি `.apk` বা C# কম্পাইল করা সম্ভব নয়)।
