import AppKit

let directory = URL(fileURLWithPath: CommandLine.arguments[1]).appendingPathComponent("Studio.iconset")
try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
for base in [16,32,128,256,512] {
    for scale in [1,2] {
        let size=base*scale
        let bitmap=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:size,pixelsHigh:size,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current=NSGraphicsContext(bitmapImageRep:bitmap)
        let factor=CGFloat(size)/512
        let transform=AffineTransform(scale:factor)
        let box=NSBezierPath(roundedRect:NSRect(x:33,y:33,width:446,height:446),xRadius:108,yRadius:108)
        box.transform(using:transform)
        NSGradient(starting:NSColor(srgbRed:0.67,green:0.97,blue:0.76,alpha:1),ending:NSColor(srgbRed:0.25,green:0.69,blue:0.49,alpha:1))?.draw(in:box,angle:302)
        let symbol=NSBezierPath()
        func point(_ x:CGFloat,_ y:CGFloat)->NSPoint {NSPoint(x:x,y:y)}
        symbol.move(to:point(256,376));symbol.line(to:point(363,320));symbol.line(to:point(363,195))
        symbol.line(to:point(256,136));symbol.line(to:point(149,195));symbol.line(to:point(149,320));symbol.close()
        symbol.move(to:point(149,320));symbol.line(to:point(256,260));symbol.line(to:point(363,320))
        symbol.move(to:point(256,260));symbol.line(to:point(256,136))
        symbol.transform(using:transform)
        symbol.lineWidth=22*factor
        symbol.lineJoinStyle = .round
        symbol.lineCapStyle = .round
        NSColor(srgbRed:0.06,green:0.19,blue:0.13,alpha:1).setStroke()
        symbol.stroke()
        NSGraphicsContext.restoreGraphicsState()
        let path=directory.appendingPathComponent("icon_\(base)x\(base)\(scale==2 ? "@2x" : "").png")
        try bitmap.representation(using:.png,properties:[:])!.write(to:path)
    }
}
