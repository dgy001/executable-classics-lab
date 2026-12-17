"""Generate expanded Jiangnan place gazetteer + extra clan branches."""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"

# id -> place meta (Jiangnan heavy + common to-Shanghai origins)
PLACES = {
    # Shanghai
    "shanghai": ("上海", "上海市", "上海", 31.23, 121.47),
    "songjiang": ("松江", "上海市松江区", "上海", 31.03, 121.23),
    "jiading": ("嘉定", "上海市嘉定区", "上海", 31.38, 121.25),
    "chongming": ("崇明", "上海市崇明区", "上海", 31.63, 121.40),
    "qingpu": ("青浦", "上海市青浦区", "上海", 31.15, 121.12),
    "jinshan": ("金山", "上海市金山区", "上海", 30.72, 121.34),
    "nanhui": ("南汇", "上海市浦东新区", "上海", 31.05, 121.76),
    "chuansha": ("川沙", "上海市浦东新区", "上海", 31.19, 121.70),
    "baoshan": ("宝山", "上海市宝山区", "上海", 31.40, 121.48),
    "pudong": ("浦东", "上海市浦东新区", "上海", 31.22, 121.54),
    # Jiangsu
    "suzhou": ("苏州", "苏州市", "江苏", 31.30, 120.58),
    "wuxian": ("吴县", "苏州市", "江苏", 31.30, 120.58),
    "kunshan": ("昆山", "昆山市", "江苏", 31.39, 120.98),
    "wujiang": ("吴江", "苏州市吴江区", "江苏", 31.14, 120.64),
    "changshu": ("常熟", "常熟市", "江苏", 31.65, 120.75),
    "taicang": ("太仓", "太仓市", "江苏", 31.46, 121.13),
    "zhangjiagang": ("张家港", "张家港市", "江苏", 31.88, 120.55),
    "wuxi": ("无锡", "无锡市", "江苏", 31.57, 120.30),
    "jiangyin": ("江阴", "江阴市", "江苏", 31.92, 120.28),
    "yixing": ("宜兴", "宜兴市", "江苏", 31.34, 119.82),
    "changzhou": ("常州", "常州市", "江苏", 31.81, 119.97),
    "wujin": ("武进", "常州市武进区", "江苏", 31.70, 119.94),
    "yangzhou": ("扬州", "扬州市", "江苏", 32.39, 119.42),
    "nanjing": ("南京", "南京市", "江苏", 32.06, 118.80),
    "zhenjiang": ("镇江", "镇江市", "江苏", 32.19, 119.45),
    "danyang": ("丹阳", "丹阳市", "江苏", 32.00, 119.58),
    "nantong": ("南通", "南通市", "江苏", 32.01, 120.86),
    "haimen": ("海门", "南通市海门区", "江苏", 31.89, 121.18),
    "qidong": ("启东", "启东市", "江苏", 31.81, 121.66),
    "rugao": ("如皋", "如皋市", "江苏", 32.39, 120.57),
    "huaian": ("淮安", "淮安市", "江苏", 33.61, 119.02),
    "yancheng": ("盐城", "盐城市", "江苏", 33.38, 120.14),
    "xuzhou": ("徐州", "徐州市", "江苏", 34.26, 117.19),
    # Zhejiang
    "hangzhou": ("杭州", "杭州市", "浙江", 30.27, 120.15),
    "haining": ("海宁", "海宁市", "浙江", 30.53, 120.69),
    "yuhang": ("余杭", "杭州市余杭区", "浙江", 30.42, 120.30),
    "huzhou": ("湖州", "湖州市", "浙江", 30.87, 120.09),
    "nanxun": ("南浔", "湖州市南浔区", "浙江", 30.85, 120.43),
    "deqing": ("德清", "德清县", "浙江", 30.54, 119.97),
    "jiaxing": ("嘉兴", "嘉兴市", "浙江", 30.75, 120.76),
    "pinghu": ("平湖", "平湖市", "浙江", 30.70, 121.02),
    "tongxiang": ("桐乡", "桐乡市", "浙江", 30.63, 120.56),
    "haiyan": ("海盐", "海盐县", "浙江", 30.53, 120.95),
    "ningbo": ("宁波", "宁波市", "浙江", 29.87, 121.55),
    "yinxian": ("鄞县", "宁波市鄞州区", "浙江", 29.82, 121.55),
    "zhenhai": ("镇海", "宁波市镇海区", "浙江", 29.95, 121.72),
    "cixi": ("慈溪", "慈溪市", "浙江", 30.17, 121.27),
    "yuyao": ("余姚", "余姚市", "浙江", 30.04, 121.15),
    "fenghua": ("奉化", "宁波市奉化区", "浙江", 29.66, 121.41),
    "ninghai": ("宁海", "宁海县", "浙江", 29.30, 121.43),
    "xiangshan": ("象山", "象山县", "浙江", 29.48, 121.87),
    "shaoxing": ("绍兴", "绍兴市", "浙江", 30.00, 120.58),
    "shangyu": ("上虞", "绍兴市上虞区", "浙江", 30.03, 120.87),
    "zhuji": ("诸暨", "诸暨市", "浙江", 29.71, 120.24),
    "shengxian": ("嵊县", "嵊州市", "浙江", 29.58, 120.83),
    "wenzhou": ("温州", "温州市", "浙江", 28.00, 120.70),
    "ruian": ("瑞安", "瑞安市", "浙江", 27.78, 120.65),
    "yueqing": ("乐清", "乐清市", "浙江", 28.12, 120.98),
    "taizhou": ("台州", "台州市", "浙江", 28.66, 121.42),
    "huangyan": ("黄岩", "台州市黄岩区", "浙江", 28.65, 121.26),
    "jinhua": ("金华", "金华市", "浙江", 29.08, 119.65),
    "lanxi": ("兰溪", "兰溪市", "浙江", 29.21, 119.46),
    "yiwu": ("义乌", "义乌市", "浙江", 29.31, 120.07),
    "dongyang": ("东阳", "东阳市", "浙江", 29.29, 120.24),
    "quzhou": ("衢州", "衢州市", "浙江", 28.97, 118.87),
    "lishui": ("丽水", "丽水市", "浙江", 28.45, 119.92),
    # Anhui
    "hefei": ("合肥", "合肥市", "安徽", 31.82, 117.23),
    "huizhou": ("徽州", "黄山市", "安徽", 29.72, 118.34),
    "xiuning": ("休宁", "黄山市休宁县", "安徽", 29.79, 118.18),
    "shexian": ("歙县", "黄山市歙县", "安徽", 29.86, 118.43),
    "jixi": ("绩溪", "宣城市绩溪县", "安徽", 30.07, 118.58),
    "wuyuan": ("婺源", "上饶市婺源县", "江西", 29.25, 117.86),
    "qimen": ("祁门", "黄山市祁门县", "安徽", 29.86, 117.72),
    "yixian": ("黟县", "黄山市黟县", "安徽", 29.93, 117.94),
    "anqing": ("安庆", "安庆市", "安徽", 30.53, 117.05),
    "tongcheng": ("桐城", "桐城市", "安徽", 31.04, 116.97),
    "wuhu": ("芜湖", "芜湖市", "安徽", 31.33, 118.38),
    "xuancheng": ("宣城", "宣城市", "安徽", 30.94, 118.75),
    "jingxian": ("泾县", "宣城市泾县", "安徽", 30.69, 118.41),
    "ningguo": ("宁国", "宁国市", "安徽", 30.63, 118.98),
    # Junwang / classic
    "yingchuan": ("颍川", "河南省许昌市一带", "河南", 34.04, 113.85),
    "taiyuan": ("太原", "太原市", "山西", 37.87, 112.55),
    "langya": ("琅琊", "山东省临沂市一带", "山东", 35.10, 118.35),
    "qinghe": ("清河", "河北省清河县一带", "河北", 37.07, 115.67),
    "longxi": ("陇西", "甘肃省定西一带", "甘肃", 35.00, 104.60),
    "donghai": ("东海", "江苏省连云港一带", "江苏", 34.60, 119.20),
    "runan": ("汝南", "河南省驻马店一带", "河南", 33.00, 114.35),
    "yanling": ("延陵", "常州市一带", "江苏", 31.78, 119.95),
    "peiguo": ("沛国", "江苏省沛县一带", "江苏", 34.73, 116.94),
    "wuxing": ("吴兴", "湖州市", "浙江", 30.87, 120.09),
    "kuaiji": ("会稽", "绍兴市", "浙江", 30.00, 120.58),
    "boling": ("博陵", "河北省安国一带", "河北", 38.42, 115.32),
    "fanyang": ("范阳", "河北省涿州一带", "河北", 39.49, 115.97),
    "hongnong": ("弘农", "河南省灵宝一带", "河南", 34.50, 110.87),
    "chenliu": ("陈留", "河南省开封一带", "河南", 34.65, 114.50),
    "tianshui": ("天水", "天水市", "甘肃", 34.58, 105.72),
}

ALIASES = {
    "上海": "shanghai", "沪": "shanghai", "申": "shanghai", "上海县": "shanghai",
    "松江府": "songjiang", "松江": "songjiang", "华亭": "songjiang",
    "嘉定": "jiading", "嘉定县": "jiading",
    "崇明": "chongming", "崇明县": "chongming",
    "青浦": "qingpu", "青浦县": "qingpu",
    "金山": "jinshan", "金山县": "jinshan",
    "南汇": "nanhui", "南汇县": "nanhui",
    "川沙": "chuansha", "川沙厅": "chuansha", "川沙县": "chuansha",
    "宝山": "baoshan", "宝山县": "baoshan",
    "浦东": "pudong",
    "苏州": "suzhou", "蘇州": "suzhou", "苏州府": "suzhou",
    "吴县": "wuxian", "吳縣": "wuxian", "吴郡": "wuxian",
    "苏州府吴县": "wuxian", "蘇州府吳縣": "wuxian", "苏州吴县": "wuxian",
    "蘇州吳縣": "wuxian", "江苏苏州府吴县": "wuxian", "江苏吴县": "wuxian",
    "昆山": "kunshan", "崑山": "kunshan", "昆山县": "kunshan",
    "吴江": "wujiang", "吴江县": "wujiang",
    "常熟": "changshu", "常熟县": "changshu", "昭文": "changshu",
    "太仓": "taicang", "太仓州": "taicang", "镇洋": "taicang",
    "张家港": "zhangjiagang", "沙洲": "zhangjiagang",
    "无锡": "wuxi", "無錫": "wuxi", "无锡县": "wuxi", "金匮": "wuxi",
    "江阴": "jiangyin", "江阴县": "jiangyin",
    "宜兴": "yixing", "宜兴县": "yixing", "荆溪": "yixing",
    "常州": "changzhou", "常州府": "changzhou", "武进": "wujin", "武进县": "wujin",
    "阳湖": "changzhou",
    "扬州": "yangzhou", "揚州": "yangzhou", "江都": "yangzhou", "甘泉": "yangzhou",
    "南京": "nanjing", "金陵": "nanjing", "江宁": "nanjing", "上元": "nanjing",
    "镇江": "zhenjiang", "鎮江": "zhenjiang", "丹徒": "zhenjiang",
    "丹阳": "danyang", "丹阳县": "danyang",
    "南通": "nantong", "通州": "nantong", "通州直隶州": "nantong",
    "海门": "haimen", "海门厅": "haimen", "海门县": "haimen",
    "启东": "qidong", "啟東": "qidong",
    "如皋": "rugao", "如皋县": "rugao",
    "淮安": "huaian", "淮阴": "huaian", "山阳": "huaian",
    "盐城": "yancheng", "鹽城": "yancheng",
    "徐州": "xuzhou",
    "杭州": "hangzhou", "臨安": "hangzhou", "钱塘": "hangzhou", "仁和": "hangzhou",
    "海宁": "haining", "海宁州": "haining", "海宁县": "haining",
    "余杭": "yuhang", "餘杭": "yuhang",
    "湖州": "huzhou", "湖州府": "huzhou", "乌程": "huzhou", "归安": "huzhou",
    "南浔": "nanxun", "南潯": "nanxun",
    "德清": "deqing", "德清县": "deqing",
    "嘉兴": "jiaxing", "嘉兴府": "jiaxing", "秀水": "jiaxing",
    "平湖": "pinghu", "平湖县": "pinghu",
    "桐乡": "tongxiang", "桐乡县": "tongxiang",
    "海盐": "haiyan", "海盐县": "haiyan",
    "宁波": "ningbo", "寧波": "ningbo", "明州": "ningbo", "鄞": "yinxian",
    "鄞县": "yinxian", "鄞縣": "yinxian", "宁波府鄞县": "yinxian",
    "寧波府鄞縣": "yinxian", "浙江宁波府鄞县": "yinxian",
    "镇海": "zhenhai", "鎮海": "zhenhai", "镇海县": "zhenhai",
    "慈溪": "cixi", "慈谿": "cixi", "慈溪县": "cixi",
    "余姚": "yuyao", "餘姚": "yuyao", "余姚县": "yuyao",
    "奉化": "fenghua", "奉化县": "fenghua",
    "宁海": "ninghai", "寧海": "ninghai", "宁海县": "ninghai",
    "象山": "xiangshan", "象山县": "xiangshan",
    "绍兴": "shaoxing", "紹興": "shaoxing", "会稽县": "shaoxing", "山阴": "shaoxing",
    "上虞": "shangyu", "上虞县": "shangyu",
    "诸暨": "zhuji", "諸暨": "zhuji", "诸暨县": "zhuji",
    "嵊县": "shengxian", "嵊縣": "shengxian", "嵊州": "shengxian",
    "温州": "wenzhou", "溫州": "wenzhou", "永嘉": "wenzhou",
    "瑞安": "ruian", "瑞安县": "ruian",
    "乐清": "yueqing", "樂清": "yueqing",
    "台州": "taizhou", "台州府": "taizhou", "临海": "taizhou",
    "黄岩": "huangyan", "黃岩": "huangyan",
    "金华": "jinhua", "金華": "jinhua", "婺州": "jinhua",
    "兰溪": "lanxi", "蘭溪": "lanxi",
    "义乌": "yiwu", "義烏": "yiwu",
    "东阳": "dongyang", "東陽": "dongyang",
    "衢州": "quzhou",
    "丽水": "lishui", "麗水": "lishui", "处州": "lishui",
    "合肥": "hefei", "庐州": "hefei",
    "徽州": "huizhou", "新安": "huizhou", "徽州府": "huizhou",
    "休宁": "xiuning", "休寧": "xiuning", "休宁县": "xiuning", "安徽休宁县": "xiuning", "徽州休宁": "xiuning",
    "歙县": "shexian", "歙縣": "shexian", "歙": "shexian",
    "绩溪": "jixi", "績溪": "jixi", "绩溪县": "jixi",
    "婺源": "wuyuan", "婺源县": "wuyuan",
    "祁门": "qimen", "祁門": "qimen",
    "黟县": "yixian", "黟縣": "yixian",
    "安庆": "anqing", "安慶": "anqing", "怀宁": "anqing",
    "桐城": "tongcheng", "桐城县": "tongcheng",
    "芜湖": "wuhu", "蕪湖": "wuhu",
    "宣城": "xuancheng", "宁国府": "xuancheng",
    "泾县": "jingxian", "涇縣": "jingxian",
    "宁国": "ningguo", "寧國": "ningguo",
    "颍川": "yingchuan", "潁川": "yingchuan",
    "太原": "taiyuan",
    "琅琊": "langya", "琅邪": "langya",
    "清河": "qinghe",
    "陇西": "longxi", "隴西": "longxi",
    "东海": "donghai",
    "汝南": "runan",
    "延陵": "yanling",
    "沛国": "peiguo", "沛國": "peiguo",
    "吴兴": "wuxing", "吳興": "wuxing",
    "会稽": "kuaiji", "會稽": "kuaiji",
    "博陵": "boling",
    "范阳": "fanyang", "范陽": "fanyang",
    "弘农": "hongnong", "弘農": "hongnong",
    "陈留": "chenliu", "陳留": "chenliu",
    "天水": "tianshui",
}


def stop(place_id: str, era: str, year: int, event: str, aliases=None):
    name, modern, prov, lat, lng = PLACES[place_id]
    row = {
        "place": name,
        "place_id": place_id,
        "era": era,
        "year": year,
        "lat": lat,
        "lng": lng,
        "event": event,
    }
    if aliases:
        row["aliases"] = aliases
    return row


def branch(bid, name, junwang, hall, story, path, evidence, arrived=True):
    return {
        "id": bid,
        "name": name,
        "junwang": junwang,
        "hall": hall,
        "arrived_shanghai": arrived,
        "story": story,
        "path": path,
        "evidence": evidence,
    }


def ev(lib, typ, label):
    return {"library": lib, "type": typ, "label": label, "uri": ""}


# Extra branches to merge into existing surnames + new surnames
EXTRA = {
    "陈": [
        branch(
            "chen-cixi-sh", "慈溪德星堂支", "颍川", "德星堂",
            "慈溪陈氏随宁波商帮入沪，钱庄、五金业多见。",
            [stop("yingchuan", "汉魏", 200, "郡望"), stop("cixi", "明", 1500, "定著慈溪", ["慈谿"]), stop("shanghai", "清末", 1880, "入沪")],
            [ev("浙江图书馆", "谱目", "慈溪陈氏宗谱"), ev("上海图书馆", "家谱", "德星堂陈氏上海支")],
        ),
        branch(
            "chen-haimen-sh", "海门颍川堂支", "颍川", "颍川堂",
            "通海地区垦殖移民中，陈姓经海门转入上海。",
            [stop("yingchuan", "汉魏", 200, "郡望"), stop("haimen", "清", 1800, "海门厅著籍"), stop("shanghai", "民国", 1920, "迁沪")],
            [ev("南京图书馆", "谱目", "海门陈氏家谱"), ev("上海图书馆", "家谱", "颍川堂海门支")],
        ),
    ],
    "王": [
        branch(
            "wang-changshu-sh", "常熟三槐堂支", "太原", "三槐堂",
            "常熟王氏明清科第相望，近代入沪从事文教与实业。",
            [stop("taiyuan", "魏晋", 300, "郡望"), stop("changshu", "明", 1550, "著籍常熟"), stop("shanghai", "清末", 1900, "迁沪")],
            [ev("南京图书馆", "谱目", "常熟王氏宗谱"), ev("上海图书馆", "家谱", "三槐堂常熟支")],
        ),
        branch(
            "wang-nanxun-sh", "南浔太原堂支", "太原", "太原堂",
            "南浔丝商王氏在开埠后转口上海丝栈。",
            [stop("taiyuan", "魏晋", 300, "郡望"), stop("nanxun", "清", 1780, "南浔定居", ["湖州", "乌程"]), stop("shanghai", "清同治后", 1875, "丝业入沪")],
            [ev("浙江图书馆", "谱目", "南浔王氏家乘"), ev("上海图书馆", "家谱", "太原堂南浔支")],
        ),
    ],
    "张": [
        branch(
            "zhang-zhenhai-sh", "镇海清河堂支", "清河", "清河堂",
            "镇海张氏为宁波帮核心支系之一，航运与实业入沪。",
            [stop("qinghe", "汉", 100, "郡望"), stop("zhenhai", "明", 1480, "著籍镇海", ["鎮海"]), stop("shanghai", "清道光后", 1855, "入沪")],
            [ev("浙江图书馆", "谱目", "镇海张氏宗谱"), ev("上海图书馆", "家谱", "清河堂镇海支")],
        ),
        branch(
            "zhang-nantong-sh", "南通百忍堂支", "清河", "百忍堂",
            "通州张氏近代与上海工商业联系紧密。",
            [stop("qinghe", "汉", 100, "郡望"), stop("nantong", "清", 1750, "通州著籍", ["通州"]), stop("shanghai", "民初", 1912, "迁沪")],
            [ev("南京图书馆", "谱目", "通州张氏宗谱"), ev("上海图书馆", "家谱", "百忍堂南通支")],
        ),
    ],
    "李": [
        branch(
            "li-jixi-sh", "绩溪陇西堂支", "陇西", "陇西堂",
            "绩溪李氏属徽州商帮网络，经杭州转进上海。",
            [stop("longxi", "唐", 650, "郡望"), stop("jixi", "明", 1500, "绩溪著籍", ["徽州", "新安"]), stop("hangzhou", "清", 1800, "经商寄居"), stop("shanghai", "清光绪", 1890, "定居上海")],
            [ev("安徽图书馆", "谱目", "绩溪李氏家谱"), ev("上海图书馆", "家谱", "陇西堂绩溪支")],
        ),
        branch(
            "li-wuhu-sh", "芜湖敦本堂支", "陇西", "敦本堂",
            "芜湖开埠后长江商路促进李姓入沪。",
            [stop("longxi", "唐", 650, "郡望"), stop("wuhu", "清", 1850, "芜湖经商"), stop("shanghai", "清末", 1905, "迁沪")],
            [ev("安徽图书馆", "谱目", "芜湖李氏宗谱"), ev("上海图书馆", "家谱", "敦本堂芜湖支")],
        ),
    ],
    "徐": [
        branch(
            "xu-yixing-sh", "宜兴东海堂支", "东海", "东海堂",
            "宜兴徐氏近代随苏南实业浪潮进入上海。",
            [stop("donghai", "汉", 150, "郡望"), stop("yixing", "清", 1750, "著籍宜兴"), stop("shanghai", "民国", 1920, "迁沪")],
            [ev("南京图书馆", "谱目", "宜兴徐氏宗谱"), ev("上海图书馆", "家谱", "东海堂宜兴支")],
        ),
    ],
    "周": [
        branch(
            "zhou-shaoxing-sh", "绍兴汝南堂支", "汝南", "汝南堂",
            "绍兴周氏幕僚与文人传统外，近代亦有入沪经商办学。",
            [stop("runan", "汉", 120, "郡望"), stop("shaoxing", "明", 1550, "山阴/会稽著籍", ["山阴", "会稽"]), stop("shanghai", "清末", 1898, "迁沪")],
            [ev("浙江图书馆", "谱目", "会稽周氏宗谱"), ev("上海图书馆", "家谱", "汝南堂绍兴支")],
        ),
        branch(
            "zhou-changzhou-sh", "武进爱莲堂支", "汝南", "爱莲堂",
            "常州武进周姓近代入沪从事教育与出版。",
            [stop("runan", "汉", 120, "郡望"), stop("wujin", "清", 1780, "武进著籍", ["常州", "阳湖"]), stop("shanghai", "民国", 1915, "迁沪")],
            [ev("南京图书馆", "谱目", "武进周氏家谱"), ev("上海图书馆", "家谱", "爱莲堂武进支")],
        ),
    ],
    "吴": [
        branch(
            "wu-yinxian-sh", "鄞县延陵堂支", "延陵", "延陵堂",
            "鄞县吴氏随宁波帮钱庄、航运入沪。",
            [stop("yanling", "春秋—汉", 500, "郡望"), stop("yinxian", "明", 1500, "鄞县著籍", ["宁波"]), stop("shanghai", "清同治后", 1870, "入沪")],
            [ev("浙江图书馆", "谱目", "鄞县吴氏宗谱"), ev("上海图书馆", "家谱", "延陵堂鄞县支")],
        ),
        branch(
            "wu-shexian-sh", "歙县至德堂支", "延陵", "至德堂",
            "徽州歙县吴姓商人东进上海。",
            [stop("yanling", "春秋—汉", 500, "郡望"), stop("shexian", "明", 1480, "歙县著籍", ["徽州"]), stop("shanghai", "清光绪", 1885, "迁沪")],
            [ev("安徽图书馆", "谱目", "歙县吴氏宗谱"), ev("上海图书馆", "家谱", "至德堂歙县支")],
        ),
    ],
    "朱": [
        branch(
            "zhu-jiaxing-sh", "嘉兴紫阳堂支", "沛国", "紫阳堂",
            "嘉兴朱氏近代随杭嘉湖文教与商业入沪。",
            [stop("peiguo", "汉", 100, "郡望"), stop("jiaxing", "明", 1550, "嘉兴著籍", ["秀水"]), stop("shanghai", "民国", 1920, "迁沪")],
            [ev("浙江图书馆", "谱目", "嘉兴朱氏宗谱"), ev("上海图书馆", "家谱", "紫阳堂嘉兴支")],
        ),
    ],
    "沈": [
        branch(
            "shen-wuxian-sh", "吴县吴兴堂支", "吴兴", "吴兴堂",
            "吴兴沈氏迁苏后，一支自吴县转入上海。",
            [stop("wuxing", "南朝", 500, "郡望"), stop("wuxian", "明", 1550, "吴县著籍", ["苏州"]), stop("shanghai", "清末", 1900, "迁沪")],
            [ev("南京图书馆", "谱目", "吴县沈氏宗谱"), ev("上海图书馆", "家谱", "吴兴堂吴县支")],
        ),
        branch(
            "shen-deqing-sh", "德清三易堂支", "吴兴", "三易堂",
            "德清沈氏与湖州丝业网络相连，开埠后入沪。",
            [stop("wuxing", "南朝", 500, "郡望"), stop("deqing", "清", 1750, "德清著籍"), stop("shanghai", "清末", 1895, "迁沪")],
            [ev("浙江图书馆", "谱目", "德清沈氏家谱"), ev("上海图书馆", "家谱", "三易堂德清支")],
        ),
    ],
    "顾": [
        branch(
            "gu-wuxi-sh", "无锡会稽堂支", "会稽", "会稽堂",
            "无锡顾氏近代民族工业与上海联系密切。",
            [stop("kuaiji", "汉晋", 280, "郡望"), stop("wuxi", "清", 1800, "无锡著籍"), stop("shanghai", "民初", 1918, "迁沪")],
            [ev("南京图书馆", "谱目", "无锡顾氏宗谱"), ev("上海图书馆", "家谱", "会稽堂无锡支")],
        ),
    ],
}

NEW_SURNAMES = [
    {
        "surname": "刘",
        "pinyin": "Liu",
        "blurb": "彭城、中山刘氏南迁后，江南支系遍布苏浙；近代多有入沪经商从政。",
        "junwang": ["彭城", "中山"],
        "hall_names": ["彭城堂", "中山堂"],
        "sources": ["上图", "南图", "浙图"],
        "branches": [
            branch(
                "liu-suzhou-sh", "苏州彭城堂支", "彭城", "彭城堂",
                "苏州刘氏明清著籍，开埠后转入上海。",
                [stop("nanjing", "东晋", 320, "南渡寄居"), stop("suzhou", "明", 1500, "苏州著籍"), stop("shanghai", "清末", 1890, "迁沪")],
                [ev("南京图书馆", "谱目", "苏州刘氏宗谱"), ev("上海图书馆", "家谱", "彭城堂苏州支")],
            ),
            branch(
                "liu-ningbo-sh", "鄞县中山堂支", "中山", "中山堂",
                "鄞县刘氏随宁波帮入沪。",
                [stop("yinxian", "明", 1500, "鄞县著籍", ["宁波"]), stop("shanghai", "清同治后", 1875, "入沪")],
                [ev("浙江图书馆", "谱目", "鄞县刘氏宗谱"), ev("上海图书馆", "家谱", "中山堂鄞县支")],
            ),
        ],
    },
    {
        "surname": "杨",
        "pinyin": "Yang",
        "blurb": "弘农杨氏在江南以常州、杭州支较显；近代亦有徽州杨姓入沪。",
        "junwang": ["弘农"],
        "hall_names": ["弘农堂", "关西堂"],
        "sources": ["上图", "南图", "皖图"],
        "branches": [
            branch(
                "yang-changzhou-sh", "常州弘农堂支", "弘农", "弘农堂",
                "常州杨氏近代入沪从事实业与教育。",
                [stop("hongnong", "汉", 100, "郡望"), stop("changzhou", "明", 1550, "常州著籍"), stop("shanghai", "民国", 1915, "迁沪")],
                [ev("南京图书馆", "谱目", "常州杨氏宗谱"), ev("上海图书馆", "家谱", "弘农堂常州支")],
            ),
            branch(
                "yang-wuyuan-sh", "婺源关西堂支", "弘农", "关西堂",
                "婺源杨氏循徽商通道入沪。",
                [stop("hongnong", "汉", 100, "郡望"), stop("wuyuan", "明", 1500, "婺源著籍", ["徽州"]), stop("shanghai", "清光绪", 1888, "迁沪")],
                [ev("安徽图书馆", "谱目", "婺源杨氏宗谱"), ev("上海图书馆", "家谱", "关西堂婺源支")],
            ),
        ],
    },
    {
        "surname": "黄",
        "pinyin": "Huang",
        "blurb": "江夏黄氏在徽州、浙东支系发达，茶商与侨商网络促其入沪。",
        "junwang": ["江夏"],
        "hall_names": ["江夏堂", "宽和堂"],
        "sources": ["上图", "皖图", "浙图"],
        "branches": [
            branch(
                "huang-shexian-sh", "歙县江夏堂支", "江夏", "江夏堂",
                "歙县黄氏徽商东进，以上海为埠际节点。",
                [stop("shexian", "宋", 1200, "歙县繁衍", ["徽州", "新安"]), stop("hangzhou", "清", 1780, "寄居杭州"), stop("shanghai", "清光绪", 1880, "定居上海")],
                [ev("安徽图书馆", "谱目", "歙县黄氏宗谱"), ev("上海图书馆", "家谱", "江夏堂歙县支")],
            ),
            branch(
                "huang-wenzhou-sh", "温州江夏堂支", "江夏", "江夏堂",
                "温州黄氏近代随瓯商北上上海。",
                [stop("wenzhou", "明", 1550, "永嘉著籍", ["永嘉"]), stop("shanghai", "民国", 1925, "迁沪")],
                [ev("浙江图书馆", "谱目", "永嘉黄氏宗谱"), ev("上海图书馆", "家谱", "江夏堂温州支")],
            ),
        ],
    },
    {
        "surname": "赵",
        "pinyin": "Zhao",
        "blurb": "天水赵氏南迁后，杭州、苏州支系可见；近代亦有入沪。",
        "junwang": ["天水"],
        "hall_names": ["天水堂", "琴鹤堂"],
        "sources": ["上图", "浙图", "南图"],
        "branches": [
            branch(
                "zhao-hangzhou-sh", "杭州天水堂支", "天水", "天水堂",
                "杭州赵氏近代随省会与上海经济联动迁沪。",
                [stop("tianshui", "汉", 100, "郡望"), stop("hangzhou", "南宋", 1140, "临安定居"), stop("shanghai", "民国", 1920, "迁沪")],
                [ev("浙江图书馆", "谱目", "钱塘赵氏宗谱"), ev("上海图书馆", "家谱", "天水堂杭州支")],
            ),
            branch(
                "zhao-taicang-sh", "太仓琴鹤堂支", "天水", "琴鹤堂",
                "太仓赵氏近沪，近代就学就业多入上海。",
                [stop("tianshui", "汉", 100, "郡望"), stop("taicang", "明", 1550, "太仓著籍"), stop("shanghai", "清末", 1905, "迁沪")],
                [ev("南京图书馆", "谱目", "太仓赵氏宗谱"), ev("上海图书馆", "家谱", "琴鹤堂太仓支")],
            ),
        ],
    },
    {
        "surname": "孙",
        "pinyin": "Sun",
        "blurb": "乐安孙氏在江南以绍兴、无锡、余姚支较常见。",
        "junwang": ["乐安"],
        "hall_names": ["乐安堂", "富春堂"],
        "sources": ["上图", "浙图", "南图"],
        "branches": [
            branch(
                "sun-yuyao-sh", "余姚乐安堂支", "乐安", "乐安堂",
                "余姚孙氏近代入沪，文教与商业并见。",
                [stop("yuyao", "明", 1500, "余姚著籍", ["餘姚"]), stop("shanghai", "清末", 1900, "迁沪")],
                [ev("浙江图书馆", "谱目", "余姚孙氏宗谱"), ev("上海图书馆", "家谱", "乐安堂余姚支")],
            ),
            branch(
                "sun-wuxi-sh", "无锡富春堂支", "乐安", "富春堂",
                "无锡孙氏随苏南工业资本进入上海。",
                [stop("wuxi", "清", 1800, "无锡著籍"), stop("shanghai", "民初", 1916, "迁沪")],
                [ev("南京图书馆", "谱目", "无锡孙氏宗谱"), ev("上海图书馆", "家谱", "富春堂无锡支")],
            ),
        ],
    },
    {
        "surname": "胡",
        "pinyin": "Hu",
        "blurb": "安定胡氏在徽州极盛，绩溪、婺源胡姓商人是入沪徽帮主力之一。",
        "junwang": ["安定"],
        "hall_names": ["安定堂", "庐江堂"],
        "sources": ["上图", "皖图"],
        "branches": [
            branch(
                "hu-jixi-sh", "绩溪安定堂支", "安定", "安定堂",
                "绩溪胡氏茶商、墨商网络延伸至上海。",
                [stop("jixi", "明", 1480, "绩溪著籍", ["徽州", "新安"]), stop("shanghai", "清光绪", 1885, "迁沪")],
                [ev("安徽图书馆", "谱目", "绩溪胡氏宗谱"), ev("上海图书馆", "家谱", "安定堂绩溪支")],
            ),
            branch(
                "hu-ningbo-sh", "鄞县庐江堂支", "安定", "庐江堂",
                "鄞县胡氏随宁波帮入沪经营。",
                [stop("yinxian", "明", 1520, "鄞县著籍", ["宁波"]), stop("shanghai", "清同治后", 1870, "入沪")],
                [ev("浙江图书馆", "谱目", "鄞县胡氏宗谱"), ev("上海图书馆", "家谱", "庐江堂鄞县支")],
            ),
        ],
    },
    {
        "surname": "陆",
        "pinyin": "Lu",
        "blurb": "吴郡陆氏为江南著姓，吴县、嘉定、松江支系与上海地缘最近。",
        "junwang": ["吴郡", "河南"],
        "hall_names": ["吴郡堂", "河南堂"],
        "sources": ["上图", "南图"],
        "branches": [
            branch(
                "lu-wuxian-sh", "吴县吴郡堂支", "吴郡", "吴郡堂",
                "吴县陆氏近代就近入沪。",
                [stop("wuxian", "晋", 300, "吴郡著籍", ["苏州"]), stop("shanghai", "清道光后", 1850, "迁沪")],
                [ev("南京图书馆", "谱目", "吴县陆氏宗谱"), ev("上海图书馆", "家谱", "吴郡堂吴县支")],
            ),
            branch(
                "lu-songjiang-sh", "松江河南堂支", "河南", "河南堂",
                "松江陆氏在行政区划变迁中并入上海都市网络。",
                [stop("songjiang", "明", 1550, "华亭/松江著籍", ["华亭"]), stop("shanghai", "近现代", 1958, "并入上海")],
                [ev("上海图书馆", "家谱", "松江陆氏宗谱")],
            ),
        ],
    },
    {
        "surname": "钱",
        "pinyin": "Qian",
        "blurb": "吴越钱氏后裔在杭嘉湖与苏南分布广，近代多入沪。",
        "junwang": ["彭城", "下邳"],
        "hall_names": ["吴越堂", "彭城堂"],
        "sources": ["上图", "浙图", "南图"],
        "branches": [
            branch(
                "qian-hangzhou-sh", "杭州吴越堂支", "彭城", "吴越堂",
                "杭州钱氏近代迁沪，文教与金融界多见。",
                [stop("hangzhou", "宋", 980, "钱塘繁衍"), stop("shanghai", "民国", 1920, "迁沪")],
                [ev("浙江图书馆", "谱目", "钱塘钱氏宗谱"), ev("上海图书馆", "家谱", "吴越堂杭州支")],
            ),
            branch(
                "qian-wuxi-sh", "无锡彭城堂支", "彭城", "彭城堂",
                "无锡钱氏随民族工业浪潮入沪。",
                [stop("wuxi", "清", 1800, "无锡著籍"), stop("shanghai", "民初", 1915, "迁沪")],
                [ev("南京图书馆", "谱目", "无锡钱氏宗谱"), ev("上海图书馆", "家谱", "彭城堂无锡支")],
            ),
        ],
    },
    {
        "surname": "潘",
        "pinyin": "Pan",
        "blurb": "荥阳潘氏在苏州、徽州支系著名，开埠后不少入沪。",
        "junwang": ["荥阳"],
        "hall_names": ["荥阳堂", "花果堂"],
        "sources": ["上图", "南图", "皖图"],
        "branches": [
            branch(
                "pan-suzhou-sh", "苏州荥阳堂支", "荥阳", "荥阳堂",
                "苏州潘氏望族，近代子弟多活动于上海。",
                [stop("suzhou", "明", 1500, "苏州著籍", ["吴县"]), stop("shanghai", "清末", 1895, "迁沪")],
                [ev("南京图书馆", "谱目", "苏州潘氏宗谱"), ev("上海图书馆", "家谱", "荥阳堂苏州支")],
            ),
            branch(
                "pan-qimen-sh", "祁门花果堂支", "荥阳", "花果堂",
                "祁门潘氏随徽茶贸易进入上海。",
                [stop("qimen", "明", 1500, "祁门著籍", ["徽州"]), stop("shanghai", "清光绪", 1885, "迁沪")],
                [ev("安徽图书馆", "谱目", "祁门潘氏宗谱"), ev("上海图书馆", "家谱", "花果堂祁门支")],
            ),
        ],
    },
    {
        "surname": "曹",
        "pinyin": "Cao",
        "blurb": "谯国曹氏南迁后，安徽、苏南支系可考；近代有入沪工商。",
        "junwang": ["谯国"],
        "hall_names": ["谯国堂", "翊公堂"],
        "sources": ["上图", "皖图", "南图"],
        "branches": [
            branch(
                "cao-anqing-sh", "安庆谯国堂支", "谯国", "谯国堂",
                "安庆曹氏沿长江商路迁沪。",
                [stop("anqing", "清", 1750, "安庆著籍", ["怀宁"]), stop("shanghai", "清末", 1900, "迁沪")],
                [ev("安徽图书馆", "谱目", "安庆曹氏宗谱"), ev("上海图书馆", "家谱", "谯国堂安庆支")],
            ),
            branch(
                "cao-changshu-sh", "常熟翊公堂支", "谯国", "翊公堂",
                "常熟曹氏近代入沪。",
                [stop("changshu", "明", 1550, "常熟著籍"), stop("shanghai", "民国", 1918, "迁沪")],
                [ev("南京图书馆", "谱目", "常熟曹氏宗谱"), ev("上海图书馆", "家谱", "翊公堂常熟支")],
            ),
        ],
    },
    {
        "surname": "蒋",
        "pinyin": "Jiang",
        "blurb": "乐安蒋氏在宜兴、宁波、绍兴支系较多，近代入沪者众。",
        "junwang": ["乐安"],
        "hall_names": ["乐安堂", "三径堂"],
        "sources": ["上图", "南图", "浙图"],
        "branches": [
            branch(
                "jiang-yixing-sh", "宜兴乐安堂支", "乐安", "乐安堂",
                "宜兴蒋氏近代入沪从事文教与实业。",
                [stop("yixing", "明", 1550, "宜兴著籍"), stop("shanghai", "民国", 1920, "迁沪")],
                [ev("南京图书馆", "谱目", "宜兴蒋氏宗谱"), ev("上海图书馆", "家谱", "乐安堂宜兴支")],
            ),
            branch(
                "jiang-fenghua-sh", "奉化三径堂支", "乐安", "三径堂",
                "奉化蒋氏与宁波帮网络相连，近代多活动于上海。",
                [stop("fenghua", "明", 1500, "奉化著籍"), stop("shanghai", "民初", 1912, "入沪")],
                [ev("浙江图书馆", "谱目", "奉化蒋氏宗谱"), ev("上海图书馆", "家谱", "三径堂奉化支")],
            ),
        ],
    },
    {
        "surname": "冯",
        "pinyin": "Feng",
        "blurb": "始平、颍川冯氏在宁波、绍兴、扬州可见，开埠后入沪。",
        "junwang": ["始平", "颍川"],
        "hall_names": ["始平堂", "颍川堂"],
        "sources": ["上图", "浙图", "南图"],
        "branches": [
            branch(
                "feng-cixi-sh", "慈溪始平堂支", "始平", "始平堂",
                "慈溪冯氏随宁波帮入沪。",
                [stop("cixi", "明", 1500, "慈溪著籍", ["慈谿"]), stop("shanghai", "清同治后", 1875, "入沪")],
                [ev("浙江图书馆", "谱目", "慈溪冯氏宗谱"), ev("上海图书馆", "家谱", "始平堂慈溪支")],
            ),
            branch(
                "feng-yangzhou-sh", "扬州颍川堂支", "颍川", "颍川堂",
                "扬州冯氏盐商退潮后转进上海。",
                [stop("yangzhou", "清", 1750, "扬州著籍"), stop("shanghai", "清末", 1895, "迁沪")],
                [ev("南京图书馆", "谱目", "维扬冯氏宗谱"), ev("上海图书馆", "家谱", "颍川堂扬州支")],
            ),
        ],
    },
    {
        "surname": "丁",
        "pinyin": "Ding",
        "blurb": "济阳丁氏在镇江、扬州、崇明一带较多，近代近沪迁徙频繁。",
        "junwang": ["济阳"],
        "hall_names": ["济阳堂"],
        "sources": ["上图", "南图"],
        "branches": [
            branch(
                "ding-chongming-sh", "崇明济阳堂支", "济阳", "济阳堂",
                "崇明丁氏与上海一江之隔，近代大量进城。",
                [stop("chongming", "明", 1600, "崇明著籍"), stop("shanghai", "清末民初", 1900, "入城")],
                [ev("上海图书馆", "家谱", "崇明丁氏宗谱")],
            ),
            branch(
                "ding-zhenjiang-sh", "镇江济阳堂支", "济阳", "济阳堂",
                "镇江丁氏沿铁路与长江航线迁沪。",
                [stop("zhenjiang", "清", 1750, "丹徒著籍", ["丹徒"]), stop("shanghai", "清末", 1890, "迁沪")],
                [ev("南京图书馆", "谱目", "丹徒丁氏宗谱"), ev("上海图书馆", "家谱", "济阳堂镇江支")],
            ),
        ],
    },
    {
        "surname": "姚",
        "pinyin": "Yao",
        "blurb": "吴兴姚氏在湖州、绍兴支系常见，近代入沪经营丝茶与文教。",
        "junwang": ["吴兴", "南安"],
        "hall_names": ["吴兴堂", "南安堂"],
        "sources": ["上图", "浙图"],
        "branches": [
            branch(
                "yao-huzhou-sh", "湖州吴兴堂支", "吴兴", "吴兴堂",
                "湖州姚氏丝商入沪。",
                [stop("huzhou", "明", 1500, "湖州著籍", ["吴兴"]), stop("shanghai", "清同治后", 1870, "丝业入沪")],
                [ev("浙江图书馆", "谱目", "吴兴姚氏宗谱"), ev("上海图书馆", "家谱", "吴兴堂湖州支")],
            ),
            branch(
                "yao-shengxian-sh", "嵊县南安堂支", "南安", "南安堂",
                "嵊县姚氏近代入沪。",
                [stop("shengxian", "清", 1750, "嵊县著籍", ["嵊州"]), stop("shanghai", "民国", 1920, "迁沪")],
                [ev("浙江图书馆", "谱目", "嵊县姚氏宗谱"), ev("上海图书馆", "家谱", "南安堂嵊县支")],
            ),
        ],
    },
    {
        "surname": "汪",
        "pinyin": "Wang",
        "blurb": "平阳汪氏为徽州大姓，绩溪、婺源、歙县汪商入沪极多。",
        "junwang": ["平阳"],
        "hall_names": ["平阳堂", "越国堂"],
        "sources": ["上图", "皖图"],
        "branches": [
            branch(
                "wang2-jixi-sh", "绩溪平阳堂支", "平阳", "平阳堂",
                "绩溪汪氏茶墨贸易延伸至上海。",
                [stop("jixi", "明", 1480, "绩溪著籍", ["徽州"]), stop("shanghai", "清光绪", 1880, "迁沪")],
                [ev("安徽图书馆", "谱目", "绩溪汪氏宗谱"), ev("上海图书馆", "家谱", "平阳堂绩溪支")],
            ),
            branch(
                "wang2-yixian-sh", "黟县越国堂支", "平阳", "越国堂",
                "黟县汪氏随徽帮入沪。",
                [stop("yixian", "明", 1500, "黟县著籍", ["徽州"]), stop("shanghai", "清光绪", 1888, "迁沪")],
                [ev("安徽图书馆", "谱目", "黟县汪氏宗谱"), ev("上海图书馆", "家谱", "越国堂黟县支")],
            ),
        ],
    },
]


def main():
    places = {
        "canonical": {
            pid: {"name": n, "modern": m, "province": p, "lat": lat, "lng": lng}
            for pid, (n, m, p, lat, lng) in PLACES.items()
        },
        "aliases": ALIASES,
    }
    (DATA / "places.json").write_text(json.dumps(places, ensure_ascii=False, indent=2), encoding="utf-8")

    clans = json.loads((DATA / "clans.json").read_text(encoding="utf-8"))
    by_name = {s["surname"]: s for s in clans["surnames"]}
    for surname, branches in EXTRA.items():
        if surname not in by_name:
            continue
        existing_ids = {b["id"] for b in by_name[surname]["branches"]}
        for b in branches:
            if b["id"] not in existing_ids:
                by_name[surname]["branches"].append(b)
    for s in NEW_SURNAMES:
        if s["surname"] not in by_name:
            clans["surnames"].append(s)
            by_name[s["surname"]] = s
    (DATA / "clans.json").write_text(json.dumps(clans, ensure_ascii=False, indent=2), encoding="utf-8")

    # origins catalog for UI
    jiangnan_ids = [
        pid for pid, meta in PLACES.items()
        if meta[2] in {"上海", "江苏", "浙江", "安徽", "江西"}
        and pid not in {"yingchuan", "taiyuan", "langya", "qinghe", "longxi", "donghai", "runan", "peiguo", "boling", "fanyang", "hongnong", "chenliu", "tianshui"}
    ]
    # keep yanling/wuxing/kuaiji as they are also used as origins
    origins = []
    for pid in sorted(jiangnan_ids, key=lambda x: (PLACES[x][2], PLACES[x][0])):
        name, modern, prov, lat, lng = PLACES[pid]
        aliases = [a for a, i in ALIASES.items() if i == pid and a != name]
        origins.append({
            "id": pid,
            "name": name,
            "modern": modern,
            "province": prov,
            "lat": lat,
            "lng": lng,
            "aliases": aliases[:8],
        })
    (DATA / "origins.json").write_text(json.dumps({"items": origins}, ensure_ascii=False, indent=2), encoding="utf-8")

    # refresh migration overview links lightly from all branches
    nodes = {}
    links = {}
    for s in clans["surnames"]:
        for b in s["branches"]:
            jw = b.get("junwang") or "未详郡望"
            hall = b.get("hall") or "未详堂号"
            path = b.get("path") or []
            if len(path) < 2:
                continue
            origin = path[-2]["place"] if len(path) >= 2 else path[0]["place"]
            dest = path[-1]["place"]
            for n, layer in ((jw, "junwang"), (hall, "hall"), (origin, "origin"), (dest, "dest")):
                nodes[n] = {"name": n, "layer": layer}
            for a, c in ((jw, hall), (hall, origin), (origin, dest)):
                key = (a, c, s["surname"])
                links[key] = links.get(key, 0) + 8
    flow = {
        "nodes": list(nodes.values()),
        "links": [
            {"source": a, "target": c, "value": v, "surname": sn}
            for (a, c, sn), v in links.items()
        ],
    }
    (DATA / "migration_flows.json").write_text(json.dumps(flow, ensure_ascii=False, indent=2), encoding="utf-8")

    print("places", len(places["canonical"]), "aliases", len(places["aliases"]))
    print("surnames", len(clans["surnames"]))
    print("branches", sum(len(s["branches"]) for s in clans["surnames"]))
    print("origins UI", len(origins))


if __name__ == "__main__":
    main()
