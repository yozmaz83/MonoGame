const S=`GO|go
Mediterranean Avenue|brown|60|2
Community Chest|cc
Baltic Avenue|brown|60|4
Income Tax|tax|200
Reading Railroad|rr|200
Oriental Avenue|lb|100|6
Chance|ch
Vermont Avenue|lb|100|6
Connecticut Avenue|lb|120|8
Jail / Just Visiting|jail
St. Charles Place|pk|140|10
Electric Company|ut|150
States Avenue|pk|140|10
Virginia Avenue|pk|160|12
Pennsylvania Railroad|rr|200
St. James Place|or|180|14
Community Chest|cc
Tennessee Avenue|or|180|14
New York Avenue|or|200|16
Free Parking|fp
Kentucky Avenue|rd|220|18
Chance|ch
Indiana Avenue|rd|220|18
Illinois Avenue|rd|240|20
B&O Railroad|rr|200
Atlantic Avenue|yl|260|22
Ventnor Avenue|yl|260|22
Water Works|ut|150
Marvin Gardens|yl|280|24
Go To Jail|gj
Pacific Avenue|gn|300|26
North Carolina Avenue|gn|300|26
Community Chest|cc
Pennsylvania Avenue|gn|320|28
Short Line Railroad|rr|200
Chance|ch
Park Place|db|350|35
Luxury Tax|tax|100
Boardwalk|db|400|50`.split('\n').map(r=>r.split('|'));
module.exports=S;
