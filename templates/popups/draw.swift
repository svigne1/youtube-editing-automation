// Draws keyword pop-ups as transparent PNGs. Used by bin/add-popups; the style is described in CLAUDE.md ("Pop-up text").
// Usage: swift draw.swift <popups.json> <output folder>.  Colours are BT.2020 HLG code values , set a bit above the T-shirt brightness,
// so they sit correctly on the HDR footage instead of glowing.
import AppKit
// Inter ExtraBold (free, SIL Open Font License), loaded from the file next to this script; nothing is installed on the Mac.
let fontFile=URL(fileURLWithPath:#filePath).deletingLastPathComponent().appendingPathComponent("Inter-ExtraBold.ttf")
guard let fonts=CTFontManagerCreateFontDescriptorsFromURL(fontFile as CFURL) as? [CTFontDescriptor], let inter=fonts.first
else {fatalError("Missing font file: \(fontFile.path)")}
let dir=CommandLine.arguments[2], cy=0.165 // centre of the text, from the top of the frame
struct Popup:Decodable{let text:String; let sup:String?; let size:Double?}
let popups=try! JSONDecoder().decode([Popup].self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
let maxWidth:CGFloat=880 // wider text shrinks to fit
let W=1080,H=1920, cs=CGColorSpaceCreateDeviceRGB()
func col(_ r:CGFloat,_ g:CGFloat,_ b:CGFloat)->CGColor{CGColor(colorSpace:cs,components:[r,g,b,1])!}
let yellow=col(0.874,0.832,0.366), black=col(0.02,0.02,0.02)
func line(_ parts:[(String,CGFloat,CGFloat)],_ stroke:Bool)->CTLine{
 let a=NSMutableAttributedString()
 for (t,size,up) in parts{
  var at:[NSAttributedString.Key:Any]=[.font:CTFontCreateWithFontDescriptor(inter,size,nil),
   NSAttributedString.Key(kCTForegroundColorAttributeName as String):yellow,.baselineOffset:up]
  at[NSAttributedString.Key(kCTBaselineOffsetAttributeName as String)]=up
  a.append(NSAttributedString(string:t,attributes:at)) }
 return CTLineCreateWithAttributedString(a)}
func draw(_ l:CTLine,_ scale:CGFloat,_ alpha:CGFloat,_ path:String){
 let c=CGContext(data:nil,width:W,height:H,bitsPerComponent:8,bytesPerRow:0,space:cs,bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue)!
 let b=CTLineGetBoundsWithOptions(l,.useGlyphPathBounds)
 c.translateBy(x:540,y:CGFloat(H)*(1-cy)); c.scaleBy(x:scale,y:scale); c.setAlpha(alpha)
 c.beginTransparencyLayer(auxiliaryInfo:nil)
 c.setLineJoin(.round)
 let p=CGMutablePath()
 for run in CTLineGetGlyphRuns(l) as! [CTRun]{
  let n=CTRunGetGlyphCount(run); var g=[CGGlyph](repeating:0,count:n),q=[CGPoint](repeating:.zero,count:n)
  CTRunGetGlyphs(run,CFRange(),&g); CTRunGetPositions(run,CFRange(),&q)
  let at=CTRunGetAttributes(run) as NSDictionary; let f=at[kCTFontAttributeName] as! CTFont
  for i in 0..<n { if let gp=CTFontCreatePathForGlyph(f,g[i],nil){p.addPath(gp,transform:CGAffineTransform(translationX:q[i].x-b.midX,y:q[i].y-b.midY))}}}
 c.addPath(p);c.setStrokeColor(black);c.setLineWidth(26);c.strokePath()
 c.addPath(p);c.setFillColor(yellow);c.fillPath()
 c.endTransparencyLayer()
 let r=NSBitmapImageRep(cgImage:c.makeImage()!); try! r.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:path))
 if scale==1 && alpha==1 {print(CTFontCopyFullName(CTFontCreateWithFontDescriptor(inter,10,nil)),path,"size",Int(b.width),Int(b.height),"from",(cy-Double(b.height)/2/1920),"to",(cy+Double(b.height)/2/1920))}
}
let pop:[CGFloat]=[0.55,0.85,1.06,1.09,1.05,1.0]
for (n,p) in popups.enumerated(){
 func make(_ z:CGFloat)->CTLine{
  var parts:[(String,CGFloat,CGFloat)]=[(p.text,z,0)]
  if let s=p.sup { let size:CGFloat=(z*100/165).rounded(), up:CGFloat=(z*72/165).rounded(); parts.append((s,size,up)) }
  return line(parts,false)}
 var z=CGFloat(p.size ?? 165), l=make(z)
 let w=CTLineGetBoundsWithOptions(l,.useGlyphPathBounds).width
 if w>maxWidth {z*=maxWidth/w; l=make(z)}
 for (i,s) in pop.enumerated(){draw(l,s,min(1,CGFloat(i+1)/3),"\(dir)/\(n)-in-\(i).png")}
 for i in 0..<5 {draw(l,1,1-CGFloat(i+1)/6,"\(dir)/\(n)-out-\(i).png")}
 draw(l,1,1,"\(dir)/\(n)-hold.png")}
