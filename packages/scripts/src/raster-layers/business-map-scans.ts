interface ControlPoint {
	landmark: string;
	pixel: [x: number, y: number];
	place: [latitude: number, longitude: number];
}

export interface MapScan {
	file: string;
	id: string;
	outline: Array<[x: number, y: number]>;
	points: Array<ControlPoint>;
	title: string;
	year: number;
}

const sheet185 = { file: 'nmth-20200060072_P001.jpg', year: 1929 };

export const businessMapScans: Array<MapScan> = [
	{
		...sheet185,
		id: 'pingtung-1929',
		outline: [
			[3040, 245],
			[4125, 245],
			[4125, 1130],
			[4290, 1130],
			[4290, 2975],
			[2480, 2975],
			[2480, 1300],
			[2680, 1300],
			[2680, 1015],
			[3040, 1015],
		],
		points: [
			{ landmark: 'Traffic circle', pixel: [2807, 1357], place: [22.67452, 120.48682] },
			{ landmark: 'Station forecourt', pixel: [3070, 2310], place: [22.6696, 120.48628] },
			{ landmark: 'Railway at the south road', pixel: [3615, 2272], place: [22.66866, 120.48941] },
			{ landmark: 'Park, southwest corner', pixel: [3520, 1113], place: [22.67434, 120.49063] },
			{ landmark: 'Park, southeast corner', pixel: [3903, 1102], place: [22.67348, 120.49326] },
			{ landmark: 'Park, northwest corner', pixel: [3520, 752], place: [22.67678, 120.49134] },
			{
				landmark: 'Crossroads by the post office',
				pixel: [3573, 1863],
				place: [22.67021, 120.48964],
			},
			{ landmark: 'Canal bridge, south road', pixel: [3590, 2555], place: [22.66655, 120.48893] },
			{ landmark: 'Canal bridge, east road', pixel: [4248, 1855], place: [22.66902, 120.49519] },
		],
		title: '大日本職業別明細圖 屏東',
	},
	{
		...sheet185,
		id: 'qishan-1929',
		outline: [
			[1714, 545],
			[1800, 545],
			[1800, 590],
			[2085, 590],
			[2085, 445],
			[2385, 445],
			[2385, 240],
			[2480, 240],
			[2480, 1408],
			[1360, 1408],
			[1360, 1390],
			[1078, 1390],
			[1078, 990],
			[1112, 990],
			[1112, 696],
			[1710, 600],
		],
		points: [
			{ landmark: 'Station', pixel: [2379, 921], place: [22.88444, 120.48205] },
			{
				landmark: 'Renhe Street and Zhongshan Road',
				pixel: [1455, 936],
				place: [22.89048, 120.48215],
			},
			{ landmark: 'Zhongshan Road, north end', pixel: [1320, 1080], place: [22.89193, 120.48095] },
			{
				landmark: 'Pinghe Street and Zhongshan Road',
				pixel: [1697, 936],
				place: [22.88918, 120.48211],
			},
			{
				landmark: 'Pinghe Street and Zhongzheng Road',
				pixel: [1697, 1159],
				place: [22.88913, 120.48006],
			},
			{
				landmark: 'South of the school, Zhongzheng Road',
				pixel: [1868, 1159],
				place: [22.88812, 120.48001],
			},
			{
				landmark: 'South of the school, Zhongshan Road',
				pixel: [1879, 936],
				place: [22.88803, 120.48209],
			},
			{
				landmark: 'Yongfu Street and Zhongshan Road',
				pixel: [2052, 936],
				place: [22.88715, 120.48208],
			},
			{
				landmark: 'Yongfu Street and Zhongzheng Road',
				pixel: [2035, 1159],
				place: [22.88729, 120.48],
			},
			{ landmark: 'Taiping Bridge', pixel: [2175, 936], place: [22.88614, 120.48202] },
			{ landmark: 'Pinghe Street, east end', pixel: [1684, 750], place: [22.88918, 120.48324] },
			{
				landmark: 'Renhe Street and Zhongzheng Road',
				pixel: [1475, 1159],
				place: [22.89048, 120.48011],
			},
		],
		title: '大日本職業別明細圖 旗山',
	},
	{
		...sheet185,
		id: 'fengshan-1929',
		outline: [
			[402, 238],
			[1060, 238],
			[1060, 690],
			[1105, 690],
			[1105, 985],
			[1073, 985],
			[1073, 1405],
			[290, 1405],
			[290, 485],
			[402, 485],
		],
		points: [
			{ landmark: 'Station', pixel: [653, 300], place: [22.63163, 120.35747] },
			{
				landmark: 'Canal bridge south of the station',
				pixel: [651, 505],
				place: [22.63073, 120.35747],
			},
			{
				landmark: 'Caogong Road and Guangyuan Road',
				pixel: [645, 826],
				place: [22.62603, 120.35749],
			},
			{ landmark: 'West bridge', pixel: [395, 811], place: [22.62602, 120.35561] },
			{
				landmark: 'Zhongshan Road and Guangyuan Road',
				pixel: [532, 832],
				place: [22.62595, 120.35661],
			},
			{
				landmark: 'Zhongzheng Road and Guangyuan Road',
				pixel: [811, 811],
				place: [22.62584, 120.35974],
			},
			{
				landmark: 'Zhongshan Road, bend to the east',
				pixel: [532, 1030],
				place: [22.62335, 120.35737],
			},
			{
				landmark: 'Zhongshan Road, side street to the north',
				pixel: [742, 1070],
				place: [22.62242, 120.35854],
			},
			{ landmark: 'Fengshan Bridge', pixel: [988, 1075], place: [22.6205, 120.3629] },
		],
		title: '大日本職業別明細圖 鳳山',
	},
	{
		...sheet185,
		id: 'jiuqutang-1929',
		outline: [
			[1066, 240],
			[1415, 240],
			[1415, 405],
			[1500, 430],
			[1708, 430],
			[1708, 592],
			[1106, 690],
			[1066, 690],
		],
		points: [
			{ landmark: 'Station', pixel: [1289, 567], place: [22.65655, 120.42116] },
			{
				landmark: 'Station street and main street',
				pixel: [1281, 500],
				place: [22.65655, 120.4207],
			},
			{
				landmark: 'Station street, side street to the south',
				pixel: [1281, 395],
				place: [22.65655, 120.42005],
			},
			{
				landmark: 'Station street, fork at the west end',
				pixel: [1281, 322],
				place: [22.65645, 120.41861],
			},
			{ landmark: 'Sugar railway curve', pixel: [1566, 519], place: [22.65946, 120.42125] },
			{ landmark: 'Main street, south end', pixel: [1085, 499], place: [22.6548, 120.4199] },
		],
		title: '大日本職業別明細圖 九曲堂',
	},
	{
		...sheet185,
		id: 'chaozhou-1929',
		outline: [
			[1358, 1416],
			[2480, 1416],
			[2480, 2253],
			[1140, 2253],
			[1140, 2112],
			[870, 2112],
			[870, 1614],
			[1070, 1614],
			[1070, 1805],
			[1355, 1805],
			[1355, 1755],
			[1460, 1755],
			[1460, 1495],
			[1358, 1495],
		],
		points: [
			{ landmark: 'Station forecourt', pixel: [987, 1908], place: [22.55005, 120.53659] },
			{ landmark: 'Triangle park', pixel: [1361, 2011], place: [22.54956, 120.53852] },
			{ landmark: 'Canal bridge, Zhongshan Road', pixel: [1637, 1982], place: [22.5495, 120.5402] },
			{ landmark: 'Jianji Road, west end', pixel: [1634, 1579], place: [22.55148, 120.54029] },
			{ landmark: 'Jianji Road, by the temple', pixel: [1829, 1706], place: [22.55084, 120.54098] },
			{
				landmark: 'Zhongshan Road, south of the temple',
				pixel: [1855, 1937],
				place: [22.54958, 120.54115],
			},
			{
				landmark: 'Jianji Road, by the town office',
				pixel: [2245, 1790],
				place: [22.55026, 120.54313],
			},
			{
				landmark: 'Zhongshan Road, by the town office',
				pixel: [2255, 1916],
				place: [22.54967, 120.54294],
			},
			{ landmark: 'Zhongshan Road, east end', pixel: [2450, 1916], place: [22.54973, 120.54471] },
			{ landmark: 'School, northeast corner', pixel: [2024, 2079], place: [22.54872, 120.54187] },
			{ landmark: 'South street, east end', pixel: [2255, 2069], place: [22.54878, 120.54288] },
			{
				landmark: 'Zhongshan Road, by the market',
				pixel: [2026, 1927],
				place: [22.54964, 120.54181],
			},
		],
		title: '大日本職業別明細圖 潮州',
	},
	{
		...sheet185,
		id: 'donggang-1929',
		outline: [
			[1142, 2264],
			[2206, 2264],
			[2206, 2378],
			[2463, 2378],
			[2463, 2972],
			[1582, 2972],
			[1582, 2768],
			[1330, 2768],
			[1330, 2972],
			[1142, 2972],
		],
		points: [
			{ landmark: 'Donggang Bridge', pixel: [2287, 2708], place: [22.47042, 120.45321] },
			{
				landmark: 'Zhongshan Road and the bridge road',
				pixel: [1843, 2676],
				place: [22.46688, 120.44999],
			},
			{
				landmark: 'Zhongshan Road and the north street',
				pixel: [1843, 2480],
				place: [22.46754, 120.44855],
			},
			{ landmark: 'North street, east end', pixel: [2178, 2478], place: [22.46986, 120.45026] },
			{ landmark: 'Fengyu Bridge', pixel: [1265, 2448], place: [22.46427, 120.44577] },
			{ landmark: 'Penglai Bridge', pixel: [1852, 2946], place: [22.4654, 120.4526] },
			{ landmark: 'Jitang Bridge', pixel: [1408, 2676], place: [22.46465, 120.44885] },
			{ landmark: 'Gongqian Bridge', pixel: [1236, 2621], place: [22.4631, 120.44711] },
		],
		title: '大日本職業別明細圖 東港',
	},
	{
		...sheet185,
		id: 'fangliao-1929',
		outline: [
			[404, 1416],
			[787, 1416],
			[787, 1612],
			[863, 1612],
			[863, 2250],
			[290, 2250],
			[290, 1685],
			[404, 1685],
		],
		points: [
			{ landmark: 'North bridge', pixel: [542, 2181], place: [22.36813, 120.59129] },
			{
				landmark: 'Street to the beach, north end',
				pixel: [611, 2059],
				place: [22.36761, 120.59142],
			},
			{
				landmark: 'Crossroads in the middle of town',
				pixel: [577, 1866],
				place: [22.36636, 120.5929],
			},
			{ landmark: 'Fangliao Bridge', pixel: [564, 1648], place: [22.36361, 120.59413] },
			{ landmark: "Fork at Bao'an Temple", pixel: [536, 1509], place: [22.36177, 120.59601] },
			{ landmark: 'Creek mouth', pixel: [717, 1690], place: [22.36348, 120.59246] },
			{ landmark: 'Beach, north end', pixel: [761, 2058], place: [22.36695, 120.59078] },
			{ landmark: 'Beach, middle', pixel: [680, 1782], place: [22.36578, 120.59199] },
			{ landmark: 'Inland road', pixel: [396, 1866], place: [22.36726, 120.59427] },
		],
		title: '大日本職業別明細圖 枋寮',
	},
	{
		...sheet185,
		id: 'hengchun-1929',
		outline: [
			[522, 2262],
			[857, 2262],
			[857, 2314],
			[1134, 2314],
			[1134, 2972],
			[292, 2972],
			[292, 2364],
			[522, 2364],
		],
		points: [
			{ landmark: 'West Gate', pixel: [319, 2661], place: [22.00597, 120.74324] },
			{ landmark: 'South Gate', pixel: [1012, 2786], place: [22.00071, 120.74483] },
			{
				landmark: 'Main street and the sugar mill road',
				pixel: [524, 2669],
				place: [22.0032, 120.74359],
			},
			{
				landmark: 'East street and the sugar mill road',
				pixel: [524, 2528],
				place: [22.00385, 120.74508],
			},
			{ landmark: 'Road to the North Gate', pixel: [527, 2417], place: [22.00399, 120.74691] },
			{
				landmark: 'East street, by the town office',
				pixel: [755, 2528],
				place: [22.00317, 120.74599],
			},
			{
				landmark: 'City wall at the sugar mill road',
				pixel: [546, 2887],
				place: [22.00264, 120.74173],
			},
		],
		title: '大日本職業別明細圖 恆春',
	},
];
