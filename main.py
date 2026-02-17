"""
読み上げ算 (Yomiage-zan) Web Application
Soroban reading practice application with Web Speech API.
"""

import random
from typing import Optional

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel

app = FastAPI(title="読み上げ算 - Yomiage-zan")


# ---------------------------------------------------------------------------
# Models
# ---------------------------------------------------------------------------

class GenerateRequest(BaseModel):
    min_digits: int = 3      # 桁数の下限 (1-16)
    max_digits: int = 3      # 桁数の上限 (1-16)
    count: int = 5           # 口数 (number of values)
    allow_negative: bool = False  # 負の数を許可するか
    negative_ratio: float = 0.3   # 負の数の割合 (0.0-1.0)


class ScriptItem(BaseModel):
    """1つの読み上げフレーズ"""
    text: str          # 読み上げテキスト (例: "ねがいましては、")
    value: Optional[int] = None  # 対応する数値 (なければ None)
    is_transition: bool = False  # 切り替えフレーズかどうか


class GenerateResponse(BaseModel):
    numbers: list[int]
    script: list[ScriptItem]
    answer: int


# ---------------------------------------------------------------------------
# SorobanReader - Core Logic
# ---------------------------------------------------------------------------

class SorobanReader:
    """
    読み上げ算のロジックを実装するクラス。
    状態マシンで「引いては」「加えて」の切り替えを管理する。
    """

    @staticmethod
    def generate_numbers(min_digits: int, max_digits: int, count: int,
                         allow_negative: bool = False,
                         negative_ratio: float = 0.3) -> list[int]:
        """
        ランダムな数列を生成する。

        Args:
            min_digits: 桁数の下限
            max_digits: 桁数の上限
            count: 口数（数字の個数）
            allow_negative: 負の数を許可するか
            negative_ratio: 負の数の割合
        """
        numbers: list[int] = []
        running_total = 0

        for i in range(count):
            # 各数字ごとにランダムな桁数を選択
            digits = random.randint(min_digits, max_digits)
            low = 10 ** (digits - 1)
            high = 10 ** digits - 1
            value = random.randint(low, high)

            if allow_negative and i > 0:
                # 最初の数は必ず正にする
                if random.random() < negative_ratio:
                    # 負の数にする（結果がマイナスにならないよう配慮）
                    max_subtract = min(value, running_total - low)
                    if max_subtract >= low:
                        value = -random.randint(low, max_subtract)
                    # max_subtract < low の場合は正のままにする

            numbers.append(value)
            running_total += value

        return numbers

    @staticmethod
    def number_to_japanese(n: int) -> str:
        """
        数値を日本語の読みに変換する。
        例: 123 -> "123" (TTS が数字を日本語で読んでくれるのでそのまま)
        負の数の場合は絶対値を返す（符号は状態遷移で処理）
        """
        return str(abs(n))

    @classmethod
    def create_script(cls, numbers: list[int]) -> list[ScriptItem]:
        """
        数列から読み上げスクリプトを生成する。

        状態マシン:
        - 初期状態: 加算
        - 加算→減算: 「引いては、」を挿入
        - 減算→加算: 「加えて、」を挿入
        - 同じ状態が続く: 切り替えフレーズなし
        - 最初: 「ねがいましては、」
        - 最後: 「〇〇円では。」
        - それ以外: 「〇〇円なり、」
        """
        if not numbers:
            return []

        script: list[ScriptItem] = []

        # 開始フレーズ
        script.append(ScriptItem(text="ねがいましては、", is_transition=True))

        # 状態: True=加算, False=減算
        current_state_is_add = True

        for i, num in enumerate(numbers):
            is_last = (i == len(numbers) - 1)
            is_negative = num < 0
            new_state_is_add = not is_negative

            # 状態遷移チェック（最初の数字以外）
            if i > 0:
                if current_state_is_add and not new_state_is_add:
                    # 加算 → 減算
                    script.append(ScriptItem(
                        text="引いては、", is_transition=True
                    ))
                elif not current_state_is_add and new_state_is_add:
                    # 減算 → 加算
                    script.append(ScriptItem(
                        text="加えて、", is_transition=True
                    ))

            current_state_is_add = new_state_is_add

            # 数値の読み上げ
            num_text = cls.number_to_japanese(num)
            if is_last:
                text = f"{num_text}円では。"
            else:
                text = f"{num_text}円なり、"

            script.append(ScriptItem(text=text, value=num))

        return script


# ---------------------------------------------------------------------------
# API Endpoints
# ---------------------------------------------------------------------------

@app.post("/api/generate", response_model=GenerateResponse)
async def generate(req: GenerateRequest):
    """数列と読み上げスクリプトを生成する"""
    numbers = SorobanReader.generate_numbers(
        min_digits=req.min_digits,
        max_digits=req.max_digits,
        count=req.count,
        allow_negative=req.allow_negative,
        negative_ratio=req.negative_ratio,
    )
    script = SorobanReader.create_script(numbers)
    answer = sum(numbers)

    return GenerateResponse(
        numbers=numbers,
        script=script,
        answer=answer,
    )


# ---------------------------------------------------------------------------
# Static Files & SPA
# ---------------------------------------------------------------------------

app.mount("/static", StaticFiles(directory="static"), name="static")


@app.get("/")
async def index():
    return FileResponse("static/index.html")
