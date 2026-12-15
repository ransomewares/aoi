using System;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Animation;
using System.Windows.Shapes;

// Draw the record from vector geometry at the current display scale. The
// hundreds of hairline grooves are static. Only the small label and star move.
internal static class Artwork {
    static SolidColorBrush Ink(string hex) {
        return new SolidColorBrush((Color)ColorConverter.ConvertFromString(hex));
    }
    static void Add(Panel p, FrameworkElement node,double x,double y) {
        Canvas.SetLeft(node,x); Canvas.SetTop(node,y); p.Children.Add(node);
    }
    static void Glow(Panel p,string color,double x,double y,double w,double h) {
        Color c=Ink(color).Color;
        Add(p,new Ellipse { Width=w,Height=h,Fill=new RadialGradientBrush(c,Color.FromArgb(0,c.R,c.G,c.B)) },x-w/2,y-h/2);
    }
    static void Spark(Panel p,double x,double y,double size,string color) {
        Add(p,new Path {Data=Geometry.Parse("M0 -12 Q1 -1 10 0 Q1 1 0 12 Q-1 1 -10 0 Q-1 -1 0 -12 Z"),
            Fill=Ink(color),Stretch=Stretch.Fill,Width=size,Height=size*1.25},x-size/2,y-size*.625);
    }
    static void Spin(UIElement target,double seconds) {
        if(!SystemParameters.ClientAreaAnimation || RenderCapability.Tier==0)return;
        var turn=new RotateTransform();
        target.RenderTransformOrigin=new Point(.5,.5);
        target.RenderTransform=turn;
        turn.BeginAnimation(RotateTransform.AngleProperty,new DoubleAnimation(0,360,TimeSpan.FromSeconds(seconds)){RepeatBehavior=RepeatBehavior.Forever});
    }
    internal static void Draw(Grid host) {
        var sky=new Canvas();
        host.Children.Add(sky);
        Glow(sky,"#9954359D",101,268,690,680);
        Glow(sky,"#D58B4FAB",246,254,507,508);
        Glow(sky,"#CFEE689C",138,185,445,389);
        Glow(sky,"#AA625AF9",275,338,460,340);
        var rnd=new Random(41);
        for(int i=0;i<142;i++) {
            double w=rnd.NextDouble()*1.7+.35;
            Add(sky,new Ellipse{Width=w,Height=w,Fill=Ink("#FFEEE9"),Opacity=.2+.65*rnd.NextDouble()},rnd.Next(417),rnd.Next(510));
        }
        var center=new Point(216,260);
        for(int i=0;i<4;i++) {
            int r=161+12*i;
            Add(sky,new Ellipse{Width=2*r,Height=2*r,StrokeThickness=.8,Stroke=Ink(i==1?"#54FFE4F2":"#23FFE2FC")},center.X-r,center.Y-r);
        }
        var drawing=new DrawingGroup();
        using(var dc=drawing.Open()){
            var o=new Point(154,154);
            dc.DrawEllipse(Ink("#100E1A"),new Pen(Ink("#DFFFFF"),1.1),o,153,153);
            var fan=new string[]{"#A9A1F4","#F095C5","#8D9EFF","#FFE1F4","#F97196","#9E8BF7"};
            for(int i=0;i<720;i++){
                double a=i*Math.PI/360, b=a+.011;
                var shape=new StreamGeometry();
                using(var ctx=shape.Open()){
                    ctx.BeginFigure(o,true,true);
                    ctx.LineTo(new Point(154+151*Math.Cos(a),154+151*Math.Sin(a)),false,false);
                    ctx.LineTo(new Point(154+151*Math.Cos(b),154+151*Math.Sin(b)),false,false);
                }
                double power=Math.Pow(.5+.5*Math.Cos(4*a+2.6),6)*.31+Math.Pow(.5+.5*Math.Cos(2*a-2.2),11)*.29+.022;
                Color l=Ink(fan[i/120]).Color, r=Ink(fan[(i/120+1)%6]).Color;
                double f=(i%120)/120.0;
                var light=new SolidColorBrush(Color.FromRgb((byte)(l.R+(r.R-l.R)*f),(byte)(l.G+(r.G-l.G)*f),(byte)(l.B+(r.B-l.B)*f)));
                light.Opacity=power;
                dc.DrawGeometry(light,null,shape);
            }
            for(int r=54;r<=151;r++){
                var groove=Ink(r%23==1?"#70000000": r%2==0?"#46080614":"#25FFE2FF");
                dc.DrawEllipse(null,new Pen(groove,.25+rnd.NextDouble()*.65),o,r,r);
            }
            dc.DrawEllipse(null,new Pen(Ink("#99EEB8FC"),.8),o,149,149);
            dc.DrawEllipse(null,new Pen(Ink("#0D0913"),4),o,53,53);
        }
        drawing.Freeze();
        Add(sky,new Image{Source=new DrawingImage(drawing),Width=308,Height=308},62,106);
        var label=new Canvas{Width=100,Height=100};
        var paper=new LinearGradientBrush(Ink("#FFD2D0").Color,Ink("#8372F1").Color,78);
        paper.GradientStops.Add(new GradientStop(Ink("#FA85BD").Color,.41));
        Add(label,new Ellipse{Width=100,Height=100,Fill=paper,Stroke=Ink("#FFE2E0")},0,0);
        for(int i=0;i<7;i++){
            int y=i*4;
            Add(label,new Path{Data=Geometry.Parse("M8 66 Q27 "+(25+y)+" 51 "+(65+y/2)+" T92 57"),Stroke=Ink("#AAFFF2EA"),StrokeThickness=.7},0,0);
        }
        Add(label,new TextBlock{Text="aoi",FontSize=21,FontWeight=FontWeights.Bold,Foreground=Ink("#451C44")},33,7);
        Add(label,new Ellipse{Width=11,Height=11,Fill=Ink("#191124"),Stroke=Ink("#FFE0F0")},44.5,44.5);
        Add(sky,label,166,210);Spin(label,22);
        // Ribbons wrap across the foreground and vanish before the form.
        for(int i=0;i<34;i++){
            var path=new StreamGeometry();
            using(var ctx=path.Open()){
                double k=i/33.0;
                ctx.BeginFigure(new Point(-30,257+128*k),false,false);
                ctx.BezierTo(new Point(123,456-58*k),new Point(188,493-145*k),new Point(281,365+24*k),true,true);
                ctx.BezierTo(new Point(333,300+95*k),new Point(350,261-119*k),new Point(451,266-68*k),true,true);
            }
            var tint=new LinearGradientBrush(Ink("#DAFF90B2").Color,Ink("#005671FF").Color,0);
            tint.GradientStops.Add(new GradientStop(Ink("#FFAE8DFF").Color,.55));
            Add(sky,new Path{Data=path,Stroke=tint,StrokeThickness=.85,Opacity=.35+.62*i/34},0,0);
        }
        Glow(sky,"#DAFF9EAD",87,182,91,91);
        Glow(sky,"#B38F8FFF",332,365,115,115);
        Spark(sky,87,182,24,"#FFEEE1");Spark(sky,65,161,10,"#FFE5E1");
        Spark(sky,332,365,18,"#E7EDFF");Spark(sky,354,383,7,"#E8DFEE");
        Spark(sky,306,97,9,"#C5ADFF");Spark(sky,146,449,7,"#FFC7EA");
        var orbit=new Canvas{Width=346,Height=346};
        Glow(orbit,"#88FFD8DD",173,0,34,34);
        Add(orbit,new Ellipse{Width=6,Height=6,Fill=Ink("#FFEDED")},170,-3);
        Add(sky,orbit,43,87);Spin(orbit,35);
    }
}
