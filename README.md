#  🧮 読み上げ算 (Yomiage-zan)

そろばん練習用の **読み上げ算 / 読上暗算** Webアプリケーションです。
ブラウザの音声合成（Web Speech API）を活用し、数字を日本語で読み上げます。

## 主な機能

| 機能 | 説明 |
|------|------|
| 読み上げ算 | ランダムに生成された数字列を日本語で読み上げ |
| 桁数指定 | 下限〜上限の範囲で桁数をランダム選択（1〜16桁） |
| 口数指定 | 読み上げる数字の個数を設定（3〜20） |
| 速度・間隔調整 | 読み上げ速度（0.5x〜3.0x）と間隔（0.1〜3.0秒）を自由に設定 |
| 声の種類 | 自動 / 女性 / 男性 から選択 |
| 引き算対応 | 負の数を含めた加減算練習（「引いては」「加えて」の状態遷移付き） |
| 文字表示 ON/OFF | 読み上げ中の数字表示を非表示にして耳だけで練習可能 |
| 答え合わせ | 自動採点と読み上げ内容の確認 |

## 技術スタック

### バックエンド（Python）

| ライブラリ | バージョン | 用途 |
|-----------|-----------|------|
| [FastAPI](https://fastapi.tiangolo.com/) | >= 0.129.0 | Web API フレームワーク |
| [Uvicorn](https://www.uvicorn.org/) | >= 0.41.0 | ASGI サーバー |
| [Pydantic](https://docs.pydantic.dev/) | (FastAPI依存) | リクエスト/レスポンスのバリデーション |

### フロントエンド

| 技術 | 用途 |
|------|------|
| HTML / CSS / JavaScript | UI（フレームワークなし） |
| [Web Speech API](https://developer.mozilla.org/ja/docs/Web/API/Web_Speech_API) | ブラウザ内蔵の音声合成 |
| [Zen Maru Gothic](https://fonts.google.com/specimen/Zen+Maru+Gothic) | 日本語フォント |
| [IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono) | 数値表示用等幅フォント |

### パッケージ管理

- [uv](https://docs.astral.sh/uv/) — 高速な Python パッケージマネージャ

## 環境構築

### 前提条件

- Python 3.13.1 以上
- [uv](https://docs.astral.sh/uv/) がインストール済み

### セットアップ

```bash
# リポジトリをクローン
git clone https://github.com/<your-username>/Abacus-Yomiage.git
cd Abacus-Yomiage

# uv で依存パッケージをインストール
uv sync
```

## 起動方法

```bash
# 開発サーバーを起動
uv run uvicorn main:app --host 0.0.0.0 --port 8000
```

ブラウザで http://localhost:8000 にアクセスしてください。

## プロジェクト構成

```
Abacus-Yomiage/
├── main.py              # FastAPI アプリケーション（API + ロジック）
├── pyproject.toml       # プロジェクト設定・依存関係
├── README.md
├── .gitignore
└── static/
    ├── index.html       # メインページ
    ├── style.css        # スタイルシート
    └── app.js           # フロントエンドロジック
```

## API

### `POST /api/generate`

読み上げ用の数列とスクリプトを生成します。

**リクエスト:**

```json
{
  "min_digits": 3,
  "max_digits": 5,
  "count": 5,
  "allow_negative": false,
  "negative_ratio": 0.3
}
```

**レスポンス:**

```json
{
  "numbers": [123, 456, 789, 234, 567],
  "script": [
    { "text": "ねがいましては、", "value": null, "is_transition": true },
    { "text": "123円なり、", "value": 123, "is_transition": false },
    ...
    { "text": "567円では。", "value": 567, "is_transition": false }
  ],
  "answer": 2169
}
```

## ライセンス

MIT License
