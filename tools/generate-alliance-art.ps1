Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = 'Stop'

$publicDir = Join-Path $PSScriptRoot '..\public\images'
$mobileDir = Join-Path $PSScriptRoot '..\mobile\assets'
New-Item -ItemType Directory -Force -Path $publicDir, $mobileDir | Out-Null

function Color([int]$r,[int]$g,[int]$b,[int]$a=255) { [System.Drawing.Color]::FromArgb($a,$r,$g,$b) }
function Brush($color) { [System.Drawing.SolidBrush]::new($color) }
function Rect($g,$c,[single]$x,[single]$y,[single]$w,[single]$h) { $g.FillRectangle((Brush $c),$x,$y,$w,$h) }
function Ellipse($g,$c,[single]$x,[single]$y,[single]$w,[single]$h) { $g.FillEllipse((Brush $c),$x,$y,$w,$h) }
function Line($g,$c,[single]$width,[single]$x1,[single]$y1,[single]$x2,[single]$y2) { $p=[System.Drawing.Pen]::new($c,$width); $g.DrawLine($p,$x1,$y1,$x2,$y2); $p.Dispose() }
function Text($g,[string]$value,[single]$x,[single]$y,[single]$size,$c,[bool]$bold=$true) {
  $style=if($bold){[System.Drawing.FontStyle]::Bold}else{[System.Drawing.FontStyle]::Regular}
  $font=[System.Drawing.Font]::new('Segoe UI',$size,$style,[System.Drawing.GraphicsUnit]::Pixel)
  $g.DrawString($value,$font,(Brush $c),$x,$y); $font.Dispose()
}
function Poly($g,$c,[System.Drawing.PointF[]]$points) { $g.FillPolygon((Brush $c),$points) }

function DrawCrest($g,[single]$cx,[single]$cy,[single]$scale) {
  $gold=Color 240 184 74; $dark=Color 8 18 29; $emerald=Color 28 155 116
  $p=[System.Drawing.PointF[]]@(
    [System.Drawing.PointF]::new($cx,$cy), [System.Drawing.PointF]::new($cx+46*$scale,$cy+16*$scale),
    [System.Drawing.PointF]::new($cx+39*$scale,$cy+62*$scale), [System.Drawing.PointF]::new($cx,$cy+88*$scale),
    [System.Drawing.PointF]::new($cx-39*$scale,$cy+62*$scale), [System.Drawing.PointF]::new($cx-46*$scale,$cy+16*$scale)
  )
  $pen=[System.Drawing.Pen]::new($gold,[single](3*$scale)); $g.DrawPolygon($pen,$p); $pen.Dispose()
  Line $g $emerald ([single](3*$scale)) ($cx-30*$scale) ($cy+18*$scale) ($cx+30*$scale) ($cy+18*$scale)
  Ellipse $g $gold ($cx-11*$scale) ($cy+32*$scale) (22*$scale) (22*$scale)
  Line $g $dark ([single](2*$scale)) $cx ($cy+33*$scale) $cx ($cy+53*$scale)
  Line $g $dark ([single](2*$scale)) ($cx-10*$scale) ($cy+43*$scale) ($cx+10*$scale) ($cy+43*$scale)
  Text $g 'LA' ($cx-11*$scale) ($cy+58*$scale) ([single](11*$scale)) $gold
}

function NewCanvas([int]$width,[int]$height) {
  $bmp=[System.Drawing.Bitmap]::new($width,$height,[System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g=[System.Drawing.Graphics]::FromImage($bmp); $g.SmoothingMode=[System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode=[System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.TextRenderingHint=[System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $bg=[System.Drawing.Drawing2D.LinearGradientBrush]::new([System.Drawing.Rectangle]::new(0,0,$width,$height),(Color 8 15 27),(Color 21 51 49),35)
  $g.FillRectangle($bg,0,0,$width,$height); $bg.Dispose()
  return @{Bitmap=$bmp; Graphics=$g; Width=$width; Height=$height}
}

function DrawStadium($g,[int]$w,[int]$h,[bool]$hero) {
  $navy=Color 7 15 26; $seat=Color 17 34 48; $gold=Color 241 183 74; $green=Color 30 157 105
  # Upper tiers and roof trusses
  Poly $g (Color 12 27 39) ([System.Drawing.PointF[]]@([System.Drawing.PointF]::new(0,$h*.10),[System.Drawing.PointF]::new($w*.5,$h*.20),[System.Drawing.PointF]::new($w,$h*.10),[System.Drawing.PointF]::new($w,$h*.56),[System.Drawing.PointF]::new(0,$h*.56)))
  for($tier=0;$tier -lt 7;$tier++) { $y=$h*(.19+$tier*.047); Line $g (Color 53 73 84 150) 2 0 $y $w $y }
  for($x=0;$x -lt $w;$x+=23) { $y=$h*(.25+($x%91)/800); Ellipse $g (Color 232 181 82 110) $x $y 3 3; if(($x%3)-eq 0){Ellipse $g (Color 96 205 162 95) ($x+7) ($y+14) 3 3} }
  # Floodlight wash
  Poly $g (Color 70 150 178 25) ([System.Drawing.PointF[]]@([System.Drawing.PointF]::new($w*.06,$h*.19),[System.Drawing.PointF]::new($w*.42,$h*.67),[System.Drawing.PointF]::new($w*.02,$h*.67)))
  Poly $g (Color 219 178 96 24) ([System.Drawing.PointF[]]@([System.Drawing.PointF]::new($w*.94,$h*.19),[System.Drawing.PointF]::new($w*.62,$h*.67),[System.Drawing.PointF]::new($w*.98,$h*.67)))
  foreach($lightX in @(($w * 0.08),($w * 0.92))) { Line $g (Color 71 94 109) 7 $lightX ($h * 0.12) $lightX ($h * 0.44); for($n=0;$n -lt 4;$n++){Ellipse $g (Color 255 225 156 230) ($lightX-17+$n*9) ($h * 0.105) 6 6} }
  # Playing surface and line markings
  Poly $g $green ([System.Drawing.PointF[]]@([System.Drawing.PointF]::new($w*.20,$h*.47),[System.Drawing.PointF]::new($w*.80,$h*.47),[System.Drawing.PointF]::new($w*.99,$h),[System.Drawing.PointF]::new($w*.01,$h)))
  for($stripe=0;$stripe -lt 8;$stripe+=2) { $x1=$w*(.20+$stripe*.075); $x2=$w*(.20+($stripe+1)*.075); Poly $g (Color 13 113 76 90) ([System.Drawing.PointF[]]@([System.Drawing.PointF]::new($x1,$h*.47),[System.Drawing.PointF]::new($x2,$h*.47),[System.Drawing.PointF]::new($w*(.01+$stripe*.122),$h),[System.Drawing.PointF]::new($w*(.01+($stripe+1)*.122),$h))) }
  $p=[System.Drawing.Pen]::new((Color 231 242 219 190),2); $g.DrawPolygon($p,[System.Drawing.PointF[]]@([System.Drawing.PointF]::new($w*.20,$h*.47),[System.Drawing.PointF]::new($w*.80,$h*.47),[System.Drawing.PointF]::new($w*.99,$h),[System.Drawing.PointF]::new($w*.01,$h))); $p.Dispose()
  Line $g (Color 240 246 230 150) 2 ($w*.5) ($h*.48) ($w*.5) ($h*.99)
  $p=[System.Drawing.Pen]::new((Color 240 246 230 150),2); $g.DrawEllipse($p,[single]($w*.43),[single]($h*.62),[single]($w*.14),[single]($h*.25)); $p.Dispose()
  if($hero) { DrawCrest $g ($w*.78) ($h*.28) 2.2; Text $g 'LEGENDARY ALLIANCE' ($w*.07) ($h*.25) 42 (Color 246 248 251); Text $g 'GLOBAL FOOTBALL ASSETS  |  MEMBER GOVERNANCE' ($w*.072) ($h*.34) 18 $gold; Text $g 'A shared vision for the next era of the global game' ($w*.072) ($h*.395) 16 (Color 204 218 222) $false }
}

function SaveArt($name,$draw,[int]$width=1440,[int]$height=820) {
  $canvas=NewCanvas $width $height; & $draw $canvas.Graphics $canvas.Width $canvas.Height
  foreach($dir in @($publicDir,$mobileDir)) { $path=Join-Path $dir $name; $canvas.Bitmap.Save($path,[System.Drawing.Imaging.ImageFormat]::Png) }
  $canvas.Graphics.Dispose(); $canvas.Bitmap.Dispose()
}

SaveArt 'alliance-hero.png' { param($g,$w,$h) DrawStadium $g $w $h $true }
SaveArt 'football-club.png' { param($g,$w,$h) DrawStadium $g $w $h $false; Text $g 'CLUB ACQUISITIONS' 74 64 22 (Color 246 199 98); Text $g 'Global clubs. Shared ambition.' 74 101 18 (Color 221 231 235) $false }
SaveArt 'training-academy.png' {
  param($g,$w,$h)
  # Modern academy campus at dusk with floodlit training pitches
  Poly $g (Color 14 33 46) ([System.Drawing.PointF[]]@([System.Drawing.PointF]::new(0,390),[System.Drawing.PointF]::new(1440,350),[System.Drawing.PointF]::new(1440,610),[System.Drawing.PointF]::new(0,650)))
  foreach($b in 0..5){$x=90+$b*210; Rect $g (Color 21 42 57) $x (260-$b%2*34) 150 (150+$b%2*34); for($w0=0;$w0 -lt 4;$w0++){Rect $g (Color 60 119 125 165) ($x+14+$w0*32) 282 18 60}; Rect $g (Color 230 178 75) ($x+66) 365 24 45}
  foreach($field in 0..2){$fx=70+$field*440; Rect $g (Color 17 105 75) $fx 470 390 260; for($s=0;$s -lt 6;$s+=2){Rect $g (Color 8 124 83 120) ($fx+$s*65) 470 65 260}; $p=[System.Drawing.Pen]::new((Color 217 239 223 160),2); $g.DrawRectangle($p,$fx,470,390,260); $g.DrawEllipse($p,$fx+145,560,100,90); $g.DrawLine($p,$fx+195,470,$fx+195,730); $p.Dispose()}
  foreach($lx in @(90,510,930,1350)){Line $g (Color 128 164 170) 5 $lx 205 $lx 475; for($q=0;$q -lt 4;$q++){Ellipse $g (Color 248 225 166 225) ($lx-14+$q*9) 193 6 6}}
  Text $g 'TRAINING & YOUTH ACADEMIES' 74 64 22 (Color 246 199 98); Text $g 'Where talent meets world-class preparation' 74 101 18 (Color 221 231 235) $false
}
SaveArt 'sports-hospitality.png' {
  param($g,$w,$h)
  # Premium member lounge with broad views over the match
  Rect $g (Color 12 20 31) 0 0 1440 820
  Rect $g (Color 17 46 58) 64 95 1312 455
  for($i=0;$i -lt 6;$i++){Line $g (Color 189 215 214 95) 3 (100+$i*220) 96 (100+$i*220) 548}
  # distant pitch framed by glass
  Ellipse $g (Color 231 187 97 120) 930 185 190 190; Poly $g (Color 22 119 80) ([System.Drawing.PointF[]]@([System.Drawing.PointF]::new(92,405),[System.Drawing.PointF]::new(1348,405),[System.Drawing.PointF]::new(1375,545),[System.Drawing.PointF]::new(65,545)))
  for($r=0;$r -lt 4;$r++){Line $g (Color 210 230 225 90) 5 80 (300+$r*34) 1360 (300+$r*34)}
  Rect $g (Color 10 16 25) 0 560 1440 260
  # warm lounge seating and low tables
  foreach($seat in @(140,475,810,1145)){Rect $g (Color 107 65 42) $seat 606 205 115; Rect $g (Color 150 92 55) ($seat+15) 575 175 78; Ellipse $g (Color 218 177 117) ($seat+54) 716 96 23; Line $g (Color 94 61 46) 8 ($seat+65) 739 ($seat+56) 790; Line $g (Color 94 61 46) 8 ($seat+140) 739 ($seat+150) 790}
  Text $g 'SPORTS HOSPITALITY' 74 64 22 (Color 246 199 98); Text $g 'A front-row view for Alliance members' 74 101 18 (Color 221 231 235) $false
}
SaveArt 'football-technology.png' {
  param($g,$w,$h)
  # Performance lab with tactical screens and a data-rich match display
  Rect $g (Color 12 23 37) 60 92 1320 585
  Rect $g (Color 17 35 51) 90 125 805 505; Rect $g (Color 8 25 35) 920 125 390 235; Rect $g (Color 8 25 35) 920 390 390 240
  Rect $g (Color 13 93 73) 122 165 710 420
  for($x=1;$x -lt 10;$x++){Line $g (Color 109 211 183 55) 1 (122+$x*71) 165 (122+$x*71) 585}
  for($y=1;$y -lt 6;$y++){Line $g (Color 109 211 183 55) 1 122 (165+$y*70) 832 (165+$y*70)}
  $p=[System.Drawing.Pen]::new((Color 122 232 194 160),2); $g.DrawRectangle($p,122,165,710,420); $g.DrawEllipse($p,407,300,140,140); $g.DrawLine($p,477,165,477,585); $p.Dispose()
  $heat=[System.Drawing.SolidBrush]::new((Color 241 187 72 105)); $g.FillEllipse($heat,250,265,165,115); $g.FillEllipse($heat,520,380,190,135); $heat.Dispose()
  for($bar=0;$bar -lt 9;$bar++){Rect $g (Color 44 199 162) (950+$bar*34) (315-$bar*17%160) 17 (45+$bar*17%160)}
  Line $g (Color 112 226 198) 3 950 340 1280 215
  foreach($d in 0..5){Ellipse $g (Color 72 208 173) (950+$d*54) (440+$d%2*54) 22 22; Line $g (Color 64 172 157) 7 (961+$d*54) (461+$d%2*54) (961+$d*54) (500+$d%2*54)}
  Text $g 'FOOTBALL TECHNOLOGY' 74 64 22 (Color 246 199 98); Text $g 'Performance science. Match intelligence.' 74 101 18 (Color 221 231 235) $false
}
SaveArt 'alliance-crest.png' {
  param($g,$w,$h)
  $g.Clear((Color 8 15 27)); Ellipse $g (Color 16 36 48) 45 45 ($w-90) ($h-90); $p=[System.Drawing.Pen]::new((Color 240 184 74),4); $g.DrawEllipse($p,62,62,($w-124),($h-124)); $p.Dispose(); DrawCrest $g ($w/2) 145 3; Text $g 'LEGENDARY' 235 605 34 (Color 246 248 251); Text $g 'ALLIANCE' 280 653 27 (Color 240 184 74)
} 820 820

Write-Output "Rendered local Alliance artwork to $publicDir and $mobileDir"
