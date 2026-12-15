using System;
using System.IO;
using System.Reflection;
using System.Security.Cryptography;
using System.Diagnostics;
using System.Globalization;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using Microsoft.Win32;

internal sealed class Setup {
    readonly Window win;
    readonly TextBox location;
    readonly CheckBox desktop,run;
    readonly string previous,version,product,registry=@"Software\"+Build.App+@"\Setup";
    bool en=CultureInfo.CurrentUICulture.TwoLetterISOLanguageName!="ru",busy,done;
    string destination;

    T Get<T>(string name) where T:class {return (T)win.FindName(name);}
    TextBlock Text(string name){return Get<TextBlock>(name);}
    Button Btn(string name){return Get<Button>(name);}
    string L(string ru,string english){return en?english:ru;}
    static Stream Resource(string name){return Assembly.GetExecutingAssembly().GetManifestResourceStream(name);}
    static string Hash(string file){
        using(var alg=SHA256.Create())
        using(var input=File.OpenRead(file))return BitConverter.ToString(alg.ComputeHash(input)).Replace("-","");
    }
    Setup(){
        using(var xaml=Resource("Setup.xaml"))win=(Window)XamlReader.Load(xaml);
        Artwork.Draw(Get<Grid>("Art"));
        var area=SystemParameters.WorkArea;
        double scale=Math.Min(1,Math.Min((area.Width-16)/870,(area.Height-16)/526));
        win.Width=870*scale;win.Height=526*scale;
        win.Closing+=(s,e)=>{if(busy)e.Cancel=true;};
        win.PreviewKeyDown+=(s,e)=>{if(e.Key==System.Windows.Input.Key.Escape&&!busy)win.Close();};
        foreach(string name in new[]{"Drag","Caption"})
            Get<Grid>(name).MouseLeftButtonDown+=(s,e)=>win.DragMove();
        location=Get<TextBox>("Location");desktop=Get<CheckBox>("Desktop");run=Get<CheckBox>("Run");
        using(var key=Registry.CurrentUser.OpenSubKey(registry)){
            if(key!=null){
                previous=key.GetValue("Directory") as string;
                version=key.GetValue("Version") as string;
                product=key.GetValue("Product") as string;
                desktop.IsChecked=(string)key.GetValue("Desktop")=="1";
            }else desktop.IsChecked=true;
        }
        run.IsChecked=true;
        location.Text=previous==null?Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs",Build.App):previous.TrimEnd('\\');
        location.IsReadOnly=previous!=null;Btn("Folder").IsEnabled=previous==null;
        location.TextChanged+=(s,e)=>Text("Error").Text="";
        Btn("Min").Click+=(s,e)=>win.WindowState=WindowState.Minimized;
        Btn("Exit").Click+=(s,e)=>win.Close();
        Btn("Lang").Click+=(s,e)=>{en=!en;Text("Error").Text="";Paint();};
        Btn("Folder").Click+=(s,e)=>Browse();
        Btn("Go").Click+=async (s,e)=>{if(done)Finish();else if(!busy)await Install();};
        Paint();
    }
    void Paint(){
        win.Title=L("Установка aoi","aoi setup");
        Btn("Lang").Content=en?"RU":"EN";
        Btn("Folder").ToolTip=L("Выбрать папку","Choose folder");
        Text("Version").Text="aoi  "+Build.Version+"    /    Windows x64";
        Text("Heading").Text=done?L("Всё готово","All set"):busy?L("Устанавливаем aoi","Installing aoi"):
            version==Build.Version?L("Восстановление aoi","Repair aoi"):previous!=null?L("Обновление aoi","Update aoi"):L("Установка aoi","Install aoi");
        Text("Sub").Text=done?L("Ты найдёшь aoi в меню «Пуск».","Find aoi in your Start menu."):
            previous!=null?L("Твои плейлисты, избранное и настройки сохранятся.","Keep your playlists, favorites and settings."):
            L("Музыка из твоих карт osu! в отдельном плеере. Слушай даже без интернета.","Your osu! beatmaps in a dedicated music player. Listen even when you’re offline.");
        Text("PathLabel").Text=L("Папка установки","Installation folder");
        desktop.Content=L("Ярлык на рабочем столе","Desktop shortcut");
        run.Content=L("Открыть aoi после установки","Launch aoi after setup");
        Text("ActionText").Text=done?(run.IsChecked==true?L("Открыть aoi","Open aoi"):L("Готово","Done")):
            previous==null?L("Установить","Install"):version==Build.Version?L("Восстановить","Repair"):L("Обновить","Update");
        Get<StackPanel>("Options").Visibility=busy||done?Visibility.Collapsed:Visibility.Visible;
        Get<StackPanel>("Progress").Visibility=busy?Visibility.Visible:Visibility.Collapsed;
        Get<StackPanel>("Success").Visibility=done?Visibility.Visible:Visibility.Collapsed;
        Btn("Go").Visibility=busy?Visibility.Collapsed:Visibility.Visible;
        Btn("Lang").IsEnabled=Btn("Exit").IsEnabled=!busy;
        Text("Destination").Text=destination;Text("Destination").ToolTip=destination;
    }
    void Browse(){
        using(var picker=new System.Windows.Forms.FolderBrowserDialog()){
            picker.Description=L("Выбери папку для aoi","Choose a folder for aoi");
            if(Directory.Exists(location.Text))picker.SelectedPath=location.Text;
            var owner=new System.Windows.Forms.NativeWindow();
            owner.AssignHandle(new System.Windows.Interop.WindowInteropHelper(win).Handle);
            try{
                if(picker.ShowDialog(owner)!=System.Windows.Forms.DialogResult.OK)return;
                string path=picker.SelectedPath.TrimEnd('\\');
                location.Text=Path.GetFileName(path).Equals(Build.App,StringComparison.OrdinalIgnoreCase)?path:Path.Combine(picker.SelectedPath,Build.App);
                location.CaretIndex=location.Text.Length;location.ScrollToEnd();
            }finally{owner.ReleaseHandle();}
        }
    }
    string ValidateFolder(string path){
        if(!System.Text.RegularExpressions.Regex.IsMatch(path,@"^[A-Za-z]:\\")||path.IndexOfAny(new[]{'"','*','?','<','>','|','/','\n','\r'})>=0||path.Substring(2).Contains(":")||path.Length>219)
            throw new InvalidDataException();
        var dir=Path.GetFullPath(path).TrimEnd('\\');
        if(dir.Length<4||File.Exists(dir))throw new InvalidDataException();
        var disk=new DriveInfo(Path.GetPathRoot(dir));
        if(!disk.IsReady||disk.DriveType==DriveType.Network)throw new InvalidDataException();
        if(disk.AvailableFreeSpace<Build.Size*2)throw new IOException();
        if(previous!=null && !String.Equals(dir,Path.GetFullPath(previous).TrimEnd('\\'),StringComparison.OrdinalIgnoreCase))throw new InvalidDataException();
        return dir;
    }
    async Task Install(){
        Text("Error").Text="";
        try{
            destination=ValidateFolder(location.Text.Trim());
            Version prior;
            if(Version.TryParse(version,out prior)&&prior>new Version(Build.Version)){
                Text("Error").Text=L("Уже установлена более новая версия aoi.","A newer version of aoi is already installed.");return;
            }
            string exe=Path.Combine(destination,"aoi.exe");
            if(File.Exists(exe)){
                if(previous==null){
                    Text("Error").Text=L("В папке уже есть aoi.exe. Выбери другую папку.","There is already an aoi.exe here. Choose another folder.");return;
                }
                try{using(File.Open(exe,FileMode.Open,FileAccess.ReadWrite,FileShare.None)){}}
                catch(IOException){Text("Error").Text=L("Закрой aoi, включая значок в трее, и повтори установку.","Quit aoi from the system tray and try again.");return;}
            }
            bool shortcut=desktop.IsChecked==true;
            busy=true;Paint();
            Text("Phase").Text=L("Проверяем файлы…","Checking files…");
            int code=await Task.Run(()=>Apply(destination,shortcut));
            if(code!=0&&code!=3010){
                Text("Error").Text=(code==1618?L("Дождись завершения другой установки.","Wait for the other installation to finish."):
                    L("Не удалось установить aoi. Проверь доступ к папке.","Setup failed. Check folder permissions."))+" ("+code+")";return;
            }
            if(code==3010){run.IsChecked=false;Text("Error").Text=L("Перезапусти Windows для завершения обновления.","Restart Windows to finish updating.");}
            else if(!File.Exists(exe)||await Task.Run(()=>Hash(exe))!=Build.Hash)throw new InvalidDataException();
            done=true;
        }catch(InvalidDataException){Text("Error").Text=L("Проверь путь и целостность установщика.","Check the destination path and installer integrity.");}
        catch(IOException){Text("Error").Text=L("Проверь свободное место и доступ к папке.","Check available disk space and folder permissions.");}
        catch(Exception){Text("Error").Text=L("Не удалось установить aoi. Проверь папку и повтори.","Could not install aoi. Check the folder and retry.");}
        finally{busy=false;Paint();}
    }
    int Apply(string dir,bool shortcut,bool repair=false){
        string temp=Path.Combine(Path.GetTempPath(),"aoi-"+Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(temp);
        string file=Path.Combine(temp,"aoi.msi");
        try{
            using(var target=new FileStream(file,FileMode.CreateNew,FileAccess.Write,FileShare.None))
            using(var src=Resource("player.msi"))src.CopyTo(target);
            if(Hash(file)!=Build.MsiHash)throw new InvalidDataException();
            win.Dispatcher.Invoke(new Action(()=>Text("Phase").Text=L("Устанавливаем плеер и ярлыки…","Installing the player and shortcuts…")));
            // Only MSI properties are passed. No shell or command interpreter.
            var opt=new ProcessStartInfo(Path.Combine(Environment.SystemDirectory,"msiexec.exe"),
                "/i \""+file+"\" /qn /norestart INSTALLDIR=\""+dir+"\" DESKTOPICON="+(shortcut?"1":"0")+
                (repair||String.Equals(product,Build.Product,StringComparison.OrdinalIgnoreCase)?" REINSTALL=ALL REINSTALLMODE=vomus":"")){
                UseShellExecute=false,CreateNoWindow=true};
            using(var p=Process.Start(opt)){p.WaitForExit();return p.ExitCode;}
        }finally{
            try{File.Delete(file);Directory.Delete(temp,false);}catch(IOException){}catch(UnauthorizedAccessException){}
        }
    }
    void Finish(){
        try{
            if(run.IsChecked==true){
                var exe=Path.Combine(destination,"aoi.exe");
                if(Hash(exe)!=Build.Hash)throw new InvalidDataException();
                Process.Start(new ProcessStartInfo(exe){UseShellExecute=false,WorkingDirectory=destination});
            }
            win.Close();
        }catch{Text("Error").Text=L("Открой плеер через «Пуск».","Open the player from the Start menu.");}
    }
#if QA
    void Snapshot(string file,double dpi){
        var view=Get<Viewbox>("Scale");
        view.Measure(new Size(870,526));view.Arrange(new Rect(0,0,870,526));view.UpdateLayout();
        var bmp=new RenderTargetBitmap((int)(870*dpi/96),(int)(526*dpi/96),dpi,dpi,PixelFormats.Pbgra32);
        bmp.Render(view);
        var png=new PngBitmapEncoder();png.Frames.Add(BitmapFrame.Create(bmp));
        using(var stream=File.Create(file))png.Save(stream);
    }
    void Test(string folder){
        location.Text=@"C:\Users\Player\AppData\Local\Programs\aoi";
        en=false;Paint();Snapshot(Path.Combine(folder,"setup.png"),96);
        en=true;Paint();Snapshot(Path.Combine(folder,"english.png"),144);
        done=true;destination=location.Text;Paint();Snapshot(Path.Combine(folder,"done.png"),96);
        foreach(string s in new[]{"C:\\","relative","C:\\Music\" X=1","C:\\a:b","C:\\a\\.."}){
            try{ValidateFolder(s);throw new Exception("Path accepted");}catch(InvalidDataException){}
        }
    }
    int TestInstall(string folder){
        if(Build.App!="aoi QA 41"||previous!=null)return 3;
        var path=ValidateFolder(Path.Combine(folder,"Проверка aoi"));
        if(Directory.Exists(path))return 4;
        var exe=Path.Combine(path,"aoi.exe");
        var menu=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs),Build.App+".lnk");
        var desk=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),Build.App+".lnk");
        if(File.Exists(desk)||File.Exists(menu))return 5;
        try{
            int rc=Apply(path,true);
            if(rc!=0)return rc;
            if(Hash(exe)!=Build.Hash||!File.Exists(menu)||!File.Exists(desk))return 6;
            File.WriteAllText(Path.Combine(path,"unrelated.txt"),"Test");
            File.Delete(exe);
            rc=Apply(path,true,true);
            if(rc!=0||Hash(exe)!=Build.Hash)return 9;
        }finally{
            using(var sub=Registry.CurrentUser.OpenSubKey(registry)){
                if(sub!=null){
                    Guid id;
                    if(!Guid.TryParse((string)sub.GetValue("Product"),out id))throw new Exception("Test product ID missing");
                    var opt=new ProcessStartInfo(Path.Combine(Environment.SystemDirectory,"msiexec.exe"),
                        "/x "+id.ToString("B")+" /qn /norestart"){UseShellExecute=false,CreateNoWindow=true};
                    using(var p=Process.Start(opt)){p.WaitForExit();if(p.ExitCode!=0)throw new Exception("Test uninstall "+p.ExitCode);}
                }
            }
        }
        if(File.Exists(exe)||File.Exists(menu)||File.Exists(desk))return 7;
        if(!File.Exists(Path.Combine(path,"unrelated.txt")))return 8;
        File.Delete(Path.Combine(path,"unrelated.txt"));
        Directory.Delete(path,false);
        return 0;
    }
#endif
    [STAThread] static int Main(string[] args){
        bool first;
        using(var guard=new Mutex(true,@"Local\"+Build.App+"-Setup",out first)){
            if(!first)return 1;
            try{
                var app=new Application();
                var setup=new Setup();
#if QA
                if(args.Length==1){setup.Test(args[0]);return setup.TestInstall(args[0]);}
#endif
                app.Run(setup.win);return 0;
            }catch(Exception e){
#if QA
                if(args.Length==1){File.WriteAllText(Path.Combine(args[0],"error.txt"),e.ToString());return 2;}
#endif
                MessageBox.Show("Could not start aoi setup.\n"+e.Message,"aoi");return 2;
            }
        }
    }
}
