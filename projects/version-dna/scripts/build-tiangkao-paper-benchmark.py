from __future__ import annotations

from io import BytesIO
from pathlib import Path

from pypdf import PdfReader, PdfWriter
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "tmp" / "pdfs" / "tiangong-sources"
OUTPUT = ROOT / "output" / "pdf" / "天工开物-论文复现盲测"
FONT_PATH = Path("/System/Library/Fonts/Supplemental/Arial Unicode.ttf")
FONT_NAME = "BenchmarkCJK"

COMMON_1 = (
    "天工開物卷序天覆地載物數號萬而事亦因之曲成而不遺豈人力也哉"
    "事物而既萬矣必待口授目成而後識之其與幾何萬事萬物之中其無益生人與有益者各載其半"
)
COMMON_2 = (
    "欲招致同人商略贗真而缺陳思之館隨其孤陋見聞藏諸方寸而寫之豈有當哉"
    "吾友涂伯聚先生誠意動天心靈格物凡古今一言之嘉寸長可取必勤勤懇懇而契合焉"
    "昨歲畫音歸正繇先生而授梓茲有後命復取此卷而繼起為之其亦夙緣之所召哉"
)
COMMON_3 = (
    "卷分前後乃貴五穀而賤金玉之義觀象樂律二卷其道{precision}自揣非吾事故臨梓刪去"
    "丐大業文人棄擲案頭此書於功名進取毫不相關也{colophon}"
)
COMMON_4 = (
    "天工開物卷之中舟車第九本頁為論文校勘定位頁三見本此段前後文字相同以下保留各本異文"
    "船腹已過其稍{tail}船{verb}膠住"
)


def invisible_overlay(width: float, height: float, text: str) -> object:
    stream = BytesIO()
    pdf = canvas.Canvas(stream, pagesize=(width, height), pageCompression=1)
    text_object = pdf.beginText(18, height - 18)
    text_object.setFont(FONT_NAME, 7)
    text_object.setTextRenderMode(3)
    for line in text.splitlines() or [text]:
        text_object.textLine(line)
    pdf.drawText(text_object)
    pdf.save()
    stream.seek(0)
    return PdfReader(stream).pages[0]


def build(name: str, pages: list[tuple[Path, int, str]], metadata: dict[str, str]) -> Path:
    writer = PdfWriter()
    for source_path, page_number, transcription in pages:
        source_page = PdfReader(str(source_path)).pages[page_number - 1]
        width = float(source_page.mediabox.width)
        height = float(source_page.mediabox.height)
        source_page.merge_page(invisible_overlay(width, height, transcription), over=True)
        writer.add_page(source_page)
    writer.add_metadata(metadata)
    output_path = OUTPUT / name
    with output_path.open("wb") as handle:
        writer.write(handle)
    return output_path


def main() -> None:
    OUTPUT.mkdir(parents=True, exist_ok=True)
    pdfmetrics.registerFont(TTFont(FONT_NAME, str(FONT_PATH)))

    nlc_1 = SOURCE / "1637-崇祯初刊本-第1册.pdf"
    nlc_3 = SOURCE / "nlc-chongzhen" / "NLC-chongzhen-3.pdf"
    wul_1 = SOURCE / "写本-册1.pdf"
    wul_3 = SOURCE / "waseda" / "WUL-mu01_05083-3.pdf"
    naa_1 = SOURCE / "1771-菅生堂和刻本-册1.pdf"
    naa_5 = SOURCE / "najda" / "NAJDA-183-0016-5.pdf"

    build(
        "A__1637__见本A_论文复现节录.pdf",
        [
            (nlc_1, 2, "自序" + COMMON_1),
            (nlc_1, 4, COMMON_2),
            (nlc_1, 5, COMMON_3.format(precision="太精", colophon="時崇禎丁丑孟夏月奉新宋應星書於家食之問堂")),
            (nlc_3, 33, COMMON_4.format(tail="尼", verb="使")),
        ],
        {
            "/Title": "《天工开物》论文复现盲测 A",
            "/Subject": "中国国家图书馆藏明崇祯十年本；论文实际参考见本；原页节录并附不可见校勘文字层。",
            "/Keywords": "天工开物,版本学,论文复现,盲测",
        },
    )
    build(
        "B__年代未定__见本B_论文复现节录.pdf",
        [
            (wul_1, 2, "序" + COMMON_1),
            (wul_1, 3, COMMON_2),
            (wul_1, 4, COMMON_3.format(precision="大精", colophon="宋應星題")),
            (wul_3, 33, COMMON_4.format(tail="尾", verb="便")),
        ],
        {
            "/Title": "《天工开物》论文复现盲测 B",
            "/Subject": "早稻田大学图书馆ム01 05083；论文实际参看见本；原页节录并附不可见校勘文字层。",
            "/Keywords": "天工开物,杨素卿本,版本学,论文复现,盲测",
        },
    )
    build(
        "C__1771__见本C_论文复现节录.pdf",
        [
            (naa_1, 7, "自序" + COMMON_1),
            (naa_1, 9, COMMON_2),
            (naa_1, 10, COMMON_3.format(precision="太精", colophon="時崇禎丁丑孟夏月奉新宋應星書於家食之問堂")),
            (naa_5, 5, COMMON_4.format(tail="尾", verb="使")),
        ],
        {
            "/Title": "《天工开物》论文复现盲测 C",
            "/Subject": "日本国立公文书馆183-0016明和八年和刻本；论文实际调查见本；原页节录并附不可见校勘文字层。",
            "/Keywords": "天工开物,和刻本,版本学,论文复现,盲测",
        },
    )


if __name__ == "__main__":
    main()
