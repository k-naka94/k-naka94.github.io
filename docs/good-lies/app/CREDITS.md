# Good Lies: where the data comes from

- Aerial photos: USDA National Agriculture Imagery Program (Idaho and Utah, 2021), served by the USGS National Map. Public domain. Sharpened with Real-ESRGAN (realesr-general-x4v3, BSD 3-Clause), then matched for color. The sharpening cleans up edges. It does not move anything, and it is never used to measure a distance.
- Hole shapes, greens, bunkers and water: © OpenStreetMap contributors, via kzee06/golfhaus-courses. Open Database License (ODbL) 1.0.
- Course list, and the Boise tee yardages, pars, handicaps, ratings and slopes: yardage-hub, ODbL 1.0, corrected against course websites in places.
- Salt Lake City area scorecards: read from the pages listed below in December 2026, each checked against its printed totals and the hole map.
- Heights above sea level: approximate, by hand. Extra carry with height: 1.16% per 1,000 feet (Titleist).
- Slope: heights every 20 meters from the US Geological Survey's 3D Elevation Program (elevation.nationalmap.gov), fetched December 2026. Public domain. A yard up plays a yard longer and a yard down a yard shorter, from TrackMan research reported by Golf Digest.
- Choice or swing: the approach follows Broadie and Ko, "A Simulation Model to Analyze the Impact of Distance and Direction on Golf Scores" (2009), including how far amateurs spray it by scoring level. The 0.8 stroke cut-off for a shot worth showing is from Broadie (2008).
- Weather: Open-Meteo (CC BY 4.0) and the US National Weather Service (public domain).
- Penalty strokes: the Rules of Golf, USGA and The R&A. A ball in the water costs one stroke. A ball dropped where it was lost or went out of bounds costs two, under [Model Local Rule E-5](https://usga.org/content/usga/home-page/rules-hub/rulesarticles/rules-of-golf-articles/stroke-and-distance.html). Not every course has that rule in force. Without it you hit again from where you were, which also comes to two.
- Strokes gained, the typical golfer, wind and weather: see [the numbers behind the statistics](#the-numbers-behind-the-statistics).
- Handicap: Rules of Handicapping, effective January 2024, USGA and The R&A (rules 3.1, 3.2, 5.1, 5.2, 5.7, 5.8, 5.9 and 6.1). The playing conditions adjustment is left at 0. Before there is a handicap a hole counts for at most par plus five, then net double bogey. The expected score for holes not played isn't published, so it uses 0.52 x handicap + 1.2 for nine holes, which matches the USGA's own worked example. This is an estimate, not an official Handicap Index.
- BanBury, Falcon Crest, Quail Hollow and TimberStone: yardages, pars and hole handicaps from their scorecards, supplied December 2026. Ratings are on the Quail Hollow and TimberStone cards. BanBury's are from GolfPass, matched by tee name and yardage, and Falcon Crest's are from BlueGolf. Tee boxes placed by eye on the aerial photo.
- Ridgecrest Executive, Falcon Crest Freedom and Cadet, and Ridgecrest's 18: yardages, pars, hole handicaps and ratings from GolfPass and 9holegolfcourses.com, read December 2026. None of these are mapped yet, so the maps are drawn as people play them.
- What tour pros do differently: Mark Broadie, "Assessing Golfer Performance Using Golfmetrics" (2008), "Assessing Golfer Performance on the PGA TOUR" (2012) and "Every Shot Counts" (2014). PGA TOUR 2025 averages by way of Today's Golfer, Shot Scope and the USGA and R&A distance report. Putts from three feet: GOLF.com. Shot spread at 300 yards: Scott Fawcett in Golf Digest, 2020. Quiet eye: Vine, Moore and Wilson, Frontiers in Psychology, 2011, and Vickers, International Journal of Golf Science, 2012.
- Drill and warm-up pictures: made for Good Lies in Blender.
- Codes for sharing a map: QR Code Generator for JavaScript, Kazuhiko Arase, MIT licence.
- Typeface: Inter, SIL Open Font License 1.1.

`courses.json` and `index.json` are derived from the ODbL sources above and are available under the same licence: https://opendatacommons.org/licenses/odbl/1-0/

## The numbers behind the statistics

Checked against the pages below on January 1 and 2, 2027. `node tests/good-lies/model.cjs` compares the app's numbers with these figures and fails if they drift apart. `node tests/good-lies/habits.cjs` plays invented golfers, whose real ability is known, through the habit check.

| What | Source |
| --- | --- |
| Tour strokes to finish, by distance and lie, and tour putting | Mark Broadie, "Assessing Golfer Performance on the PGA TOUR" (2011), table 9, and "Every Shot Counts" (2014). All 166 figures off the green are in the app as published |
| Putts made, 0 to 25 handicap, 8 distances | Shot Scope, in [MyGolfSpy, August 14, 2025](https://mygolfspy.com/news-opinion/putting-make-percentage-by-handicap-full-chart-are-you-above-or-below-average/) |
| Where a three-putt becomes likelier than a one-putt | Shot Scope, in [Golf Monthly](https://www.golfmonthly.com/features/golfs-putting-precipice-at-what-distance-is-a-3-putt-more-likely-than-a-1-putt) |
| Three-putts | Shot Scope, in [Golf Monthly, August 16, 2024](https://golfmonthly.com/features/data-reveals-how-many-3-putts-amateur-golfers-make-per-round) |
| Putts per round | Shot Scope, in [MyGolfSpy, August 8, 2025](https://mygolfspy.com/news-opinion/instruction/how-many-putts-should-you-have-per-round-based-on-your-handicap/) |
| Greens hit per round | Shot Scope, in [Golf Monthly, September 11, 2026](https://www.golfmonthly.com/features/how-many-greens-in-regulation-5-10-and-15-handicap-golfers) |
| Greens hit and distance left from 100 and 150 yards | Shot Scope, in [MyGolfSpy, January 26, 2026](https://mygolfspy.com/news-opinion/instruction/100-yards-feels-like-a-scoring-shot-but-the-data-says-otherwise/) |
| Par 3 scores and greens hit, by length | Shot Scope, in [Golf Monthly, May 2, 2025](https://golfmonthly.com/features/do-you-play-par-3s-better-than-the-average-amateur-golfer-compare-using-the-latest-2025-data) |
| Par 4 and par 5 scores | Shot Scope, in [MyGolfSpy, April 30, 2026](https://mygolfspy.com/news-opinion/instruction/what-you-should-expect-to-shoot-on-each-hole-based-on-your-handicap/) |
| Up and downs, strokes to finish and distance left inside 50 yards | Shot Scope, in [MyGolfSpy, October 23, 2025](https://mygolfspy.com/news-opinion/how-good-is-your-short-game-performance-chart-by-handicap/) |
| Penalties per round | Shot Scope, ["Strokes Gained"](https://shotscope.com/ebook/Strokes_Gained.pdf), page 4. Arccos counts fewer at the same handicap |
| How far shots scatter | Broadie and Ko (2009) for direction by skill, fitted to the greens hit and distances left above, on the greens of this app's own courses |
| Wind: .68% of a shot for each mph into you, .25% to .55% behind you depending on how far you hit it | TrackMan, by Andrew Rice in [GOLF.com, June 24, 2019](https://golf.com/instruction/weather-conditions-effect-golf-ball/) (300 yards, 20 mph), and Rice and PING's Chris Broadie in [Golf Digest, May 5, 2023](https://www.golfdigest.com/story/wind-formula-mistake-downhead-headwind-effects) (driver swings of 80 to 95 mph) |
| What rough weather costs | Ehrlich and others, [International Journal of Golf Science 13(1), 2025](https://lida.sport-iat.de/twm/Record/4096127), with the size of each effect as reported in Lou Stagner's newsletter, issue 118. Tour pros only. Nobody has published it for amateurs |
| How close a phone's GPS gets | [GPS.gov](https://www.gps.gov/systems/gps/performance/accuracy/): 4.9 meters under open sky. The app uses your phone's own figure when it gives one |

What is estimated rather than published, so nobody mistakes it for a measurement:

- Strokes to finish for an amateur from every distance. Shot Scope publishes averages, not a table, so the app keeps the tour table's shape and adds a gap for each handicap. That lands within about a tenth of a stroke of the published averages from chips to par 5s. On par 3s over 200 yards the published scores run up to .4 higher.
- Anything past a 25 handicap. The published figures stop there and the app carries the lines on.
- Three-putt chances at each distance. Only the crossing points, the rates per round and the putts per round are published, and the curve is fitted to those.

## Salt Lake City area scorecards

| Course | Source |
| --- | --- |
| Alpine Country Club | https://www.golfpass.com/courses/12785-alpine-country-club/scorecard-and-layout |
| Bonneville Golf Course | https://www.golfpass.com/courses/12846-bonneville-golf-course/scorecard-and-layout |
| Bountiful Ridge Golf Course | https://www.golfpass.com/courses/12771-bountiful-ridge-golf-course/scorecard-and-layout |
| Canyons Golf Course | https://18birdies.com/golf-courses/club/c2089b70-7d27-11e7-8545-0680a328ea36/canyons-golf-course |
| Cedar Hills Golf Club | https://golflink.com/golf-courses/ut/cedar-hills/cedar-hills-golf-club |
| Central Valley Golf Course | https://www.golfingrecord.com/golf-scorecard/40259d98-efc4-4b57-908a-e49cd1496e4c |
| Copper Golf Club | https://www.golfpass.com/courses/12794-copper-golf-club/scorecard-and-layout |
| Crane Field Golf Course | https://18birdies.com/golf-courses/club/af7efef0-86ac-11e4-8c28-020000005b00/crane-field-golf-course |
| Davis Park Golf Course | https://golflink.com/golf-courses/ut/fruit-heights/davis-park-golf-course |
| Eagle Mountain Golf Course | https://www.golfpass.com/courses/12773-eagle-mountain-golf-course/scorecard-and-layout |
| Eaglewood Golf Course | https://stymie.golf/golf-courses/utah/davis-county/north-salt-lake/eaglewood-golf-course-north-salt-lake |
| El Monte Golf Course | https://www.golfpass.com/courses/12811-el-monte-golf-course/scorecard-and-layout |
| Fore Lakes Golf Course | https://www.golfpass.com/courses/12847-par-3-at-fore-lakes-golf-course/scorecard-and-layout |
| Forest Dale Golf Course | https://golflink.com/golf-courses/ut/salt-lake-city/forest-dale-golf-club |
| Fox Hollow Golf Course | https://www.golfpass.com/courses/12769-fox-hollow-golf-course/scorecard-and-layout |
| Gladstan Golf Course | https://www.golfpass.com/courses/12816-gladstan-golf-course/scorecard-and-layout |
| Glen Eagle Golf Club | https://www.golfpass.com/courses/12867-glen-eagle-golf-club/scorecard-and-layout |
| Glendale Golf Course | https://www.golfpass.com/travel-advisor/courses/12849-glendale-golf-course/scorecard-and-layout |
| Glenmoor Golf Course | https://www.golfpass.com/courses/12862-glenmoor-golf-course/scorecard-and-layout |
| Hidden Valley Country Club | https://www.golfpass.com/courses/12857-hidden-valley-country-club-mountain-valley/scorecard-and-layout |
| Hobble Creek Golf Course | https://www.golfpass.com/courses/12864-hobble-creek-golf-course/scorecard-and-layout |
| Homestead Golf Club | https://www.golfpass.com/courses/12797-homestead-golf-club/scorecard-and-layout |
| The Jeremy Golf & Country Club | https://www.golfpass.com/courses/12813-jeremy-ranch-golf-country-club/scorecard-and-layout |
| Lakeside Golf Course | https://www.golfpass.com/travel-advisor/courses/12873-lakeside-golf-course/scorecard-and-layout |
| Meadow Brook Golf Course | https://www.saltlakecounty.gov/parks-recreation/facilities-and-golf/golf/meadow-brook-golf-course/ |
| Mick Riley Golf Course | https://saltlakecounty.gov/parks-recreation/facilities-and-golf/golf/mick-riley-golf-course |
| Mount Ogden Golf Course | https://www.golfpass.com/courses/12809-mount-ogden-golf-course/scorecard-and-layout |
| Mountain Dell Golf Course: Canyon | https://slc-golf.com/mountaindell/ |
| Mountain Dell Golf Course: Lake | https://slc-golf.com/mountaindell/ |
| Mountain View Golf Course | https://saltlakecounty.gov/parks-recreation/facilities-and-golf/golf/mountain-view-golf-course |
| Murray Parkway Golf Course | https://www.golfpass.com/courses/12804-murray-parkway-golf-course/scorecard-and-layout |
| Nibley Park Golf Course | https://slc-golf.com/nibleypark/ |
| Oakridge Country Club | https://www.golfpass.com/courses/12780-oakridge-country-club/scorecard-and-layout |
| Ogden Golf and Country Club | https://www.golfpass.com/courses/12810-ogden-golf-country-club/scorecard-and-layout |
| Old Mill Golf Course | https://www.golfpass.com/courses/12844-old-mill-golf-club/scorecard-and-layout |
| Park City Golf Club | https://www.golfpass.com/courses/12814-park-city-golf-club/scorecard-and-layout |
| Promontory Club: Painted Valley (Jack Nicklaus) | https://www.golfpass.com/courses/20395-promontory-club-painted-valley-golf-course/scorecard-and-layout |
| Promontory Club - Pete Dye Canyon Course | https://www.golfpass.com/courses/20397-promontory-club-dye-canyon-golf-course/scorecard-and-layout |
| Red Ledges | https://www.golfpass.com/courses/28880-red-ledges-golf-club-nicklaus-signature-course/scorecard-and-layout |
| River Oaks Golf Course | https://www.golfpass.com/courses/20402-river-oaks-golf-course/scorecard-and-layout |
| Riverbend Golf Course | https://www.saltlakecounty.gov/parks-recreation/facilities-and-golf/golf/riverbend-golf-course/ |
| Riverside Country Club | https://www.golfpass.com/courses/12823-riverside-country-club/scorecard-and-layout |
| Rose Park Golf Course | https://slc-golf.com/rosepark/ |
| Salt Lake Country Club | https://www.golfpass.com/courses/12854-the-country-club/scorecard-and-layout |
| Schneiter's Bluff Golf Course | https://www.golfpass.com/courses/12825-schneiters-bluff-golf-club/scorecard-and-layout |
| Schneiter's Riverside Golf Course | https://www.golfpass.com/courses/12826-schneiters-riverside-golf-course/scorecard-and-layout |
| Soldier Hollow Golf Course: Silver | https://stateparks.utah.gov/wp-content/uploads/sites/13/2021/04/Silver.pdf |
| Soldier Hollow Golf Course: Gold | https://stateparks.utah.gov/wp-content/uploads/sites/13/2015/02/Silver-and-Gold-ScoreCard.pdf |
| South Mountain Golf Course | https://www.saltlakecounty.gov/parks-recreation/facilities-and-golf/golf/south-mountain |
| Stansbury Park Golf Course | https://golflink.com/golf-courses/ut/tooele/stansbury-park-golf-club |
| Stonebridge Golf Club: Sagebrush | https://www.golfpass.com/courses/20522-stonebridge-golf-club-sagebrush-creekside-course/scorecard-and-layout |
| Stonebridge Golf Club: Sunrise | https://www.golfpass.com/courses/1557-stonebridge-golf-club-creekside-sunrise-course/scorecard-and-layout |
| Stonebridge Golf Club: Creekside | https://www.golfpass.com/courses/1557-stonebridge-golf-club-creekside-sunrise-course/scorecard-and-layout |
| TalonsCove Golf Club | https://www.golfpass.com/courses/20403-talonscove-at-saratoga-springs/scorecard-and-layout |
| Thanksgiving Point Golf Club | https://www.thanksgivingpointgolfclub.com/wp-content/uploads/sites/8968/2024/07/TPGC-Scorecard-v2024.pdf |
| The Barn Golf Club | https://www.golflink.com/golf-courses/ut/ogden/the-barn-golf-club |
| The Links at Sleepy Ridge | https://www.golfpass.com/courses/20365-the-links-at-sleepy-ridge/scorecard-and-layout |
| The Ranches Golf Club | https://www.golfpass.com/courses/20334-the-ranches-golf-club/scorecard-and-layout |
| The Ridge Golf Club | https://www.golfpass.com/courses/12841-ridge-golf-club/scorecard-and-layout |
| Timpanogos Golf Club | https://www.golfpass.com/courses/12822-timpanogos-golf-club-the-championship-course/scorecard-and-layout |
| Toad's National Golf Course | https://offcourse.co/courses/scorecard/toads-national-golf-course |
| Valley View Golf Course | https://www.golfpass.com/courses/12791-valley-view-golf-course/scorecard-and-layout |
| Victory Ranch Golf Club | https://golflink.com/golf-courses/ut/kamas/victory-ranch-club |
| Wasatch Mountain State Park: Lake | https://www.golfpass.com/travel-advisor/courses/12798-lake-at-wasatch-mountain-state-park |
| Wasatch Mountain State Park: Mountain | https://www.golfpass.com/courses/12796-mountain-at-wasatch-mountain-state-park/scorecard-and-layout |
| Willow Creek Country Club | https://www.golfpass.com/courses/12860-willow-creek-country-club/scorecard-and-layout |
| Wolf Creek Golf Course | https://www.golfpass.com/courses/12779-wolf-creek-golf-resort/scorecard-and-layout |

## Course emblems

The round emblems are original drawings for this app: a course's initials over the outline of one of its greens, taken from the map data above. They are not the clubs' logos. The lettering is Cinzel by Natanael Gama and contributors, under the SIL Open Font License 1.1.
