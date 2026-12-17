//! Small, read-only binding to the Realm Core C API bundled with Realm Dart 20.2.
//! All Realm handles belong to one thread. Copy strings before reading the next property.
use super::*;
use std::ffi::{c_char, c_void, CStr, CString};
type Ptr = *mut c_void;
#[repr(C)]
#[derive(Default)]
struct Class {
    name: usize,
    primary: usize,
    count: usize,
    computed: usize,
    key: u32,
    flags: i32,
}
#[repr(C)]
#[derive(Default)]
struct Property {
    name: usize,
    public: usize,
    kind: i32,
    collection: i32,
    target: usize,
    origin: usize,
    key: i64,
    flags: i32,
}
#[repr(C)]
#[derive(Default)]
struct Error {
    code: i32,
    categories: i32,
    msg: *const c_char,
    user: Ptr,
    path: Ptr,
}
#[repr(C)]
#[derive(Default)]
struct Value {
    a: u64,
    b: u64,
    kind: i32,
}
impl Value {
    fn text(&self) -> String {
        if self.kind == 3 && self.a != 0 && self.b > 0 {
            unsafe {
                String::from_utf8_lossy(std::slice::from_raw_parts(
                    self.a as *const u8,
                    self.b as usize,
                ))
                .into_owned()
            }
        } else if self.kind == 11 {
            let s = ((self.a as u128) | ((self.b as u128) << 64)).to_le_bytes();
            // osu! stores UUIDs in standard byte order.
            format!("{:032x}", u128::from_be_bytes(s))
        } else {
            String::new()
        }
    }
}
macro_rules! bind {($($f:ident($($arg:ty),*) -> $ret:ty;)*)=>{
    struct Api{_lib:libloading::Library,$($f:unsafe extern "C" fn($($arg),*)->$ret,)*}
    impl Api{fn load()->Result<Self>{
        let lib=native("realm",include_bytes!("../../native/realm_dart.dll"))?;
        unsafe{Ok(Self{$($f:*lib.get(concat!("realm_",stringify!($f),"\0").as_bytes())?,)*_lib:lib})}
    }}
}}
bind! {
    release(Ptr)->(); get_last_error(*mut Error)->bool;
    scheduler_new(Ptr,Ptr,extern "C" fn(Ptr,Ptr),extern "C" fn(Ptr)->bool,extern "C" fn(Ptr,Ptr)->bool,extern "C" fn(Ptr)->bool)->Ptr; config_set_scheduler(Ptr,Ptr)->();
    config_new()->Ptr; config_set_path(Ptr,*const c_char)->();config_set_schema_mode(Ptr,i32)->();open(Ptr)->Ptr;
    find_class(Ptr,*const c_char,*mut bool,*mut Class)->bool;
    find_property(Ptr,u32,*const c_char,*mut bool,*mut Property)->bool;
    object_find_all(Ptr,u32)->Ptr;results_count(Ptr,*mut usize)->bool;results_get_object(Ptr,usize)->Ptr;
    get_object(Ptr,u32,i64)->Ptr;get_value(Ptr,i64,*mut Value)->bool;
    get_list(Ptr,i64)->Ptr;list_size(Ptr,*mut usize)->bool;list_get(Ptr,usize,*mut Value)->bool;
    get_set(Ptr,i64)->Ptr;set_size(Ptr,*mut usize)->bool;set_get(Ptr,usize,*mut Value)->bool;
}
static API: OnceLock<Api> = OnceLock::new();
struct Handle(Ptr, &'static Api);
impl Drop for Handle {
    fn drop(&mut self) {
        unsafe { (self.1.release)(self.0) }
    }
}
impl Api {
    #[track_caller]
    fn check(&self, ok: bool) -> Result<()> {
        if !ok {
            let mut e = Error::default();
            if unsafe { (self.get_last_error)(&mut e) } && !e.msg.is_null() {
                bail!(
                    "Realm: {}",
                    unsafe { CStr::from_ptr(e.msg) }.to_string_lossy()
                )
            }
            bail!(
                "Realm не смог прочитать данные ({})",
                std::panic::Location::caller()
            )
        }
        Ok(())
    }
    #[track_caller]
    fn handle(&'static self, p: Ptr) -> Result<Handle> {
        self.check(!p.is_null())?;
        Ok(Handle(p, self))
    }
}
pub struct Db {
    db: Handle,
    api: &'static Api,
    props: std::cell::RefCell<HashMap<(u32, &'static str), (i64, i32)>>,
}
pub struct Object<'d> {
    db: &'d Db,
    ptr: Handle,
    class: u32,
}
pub struct Rows<'d> {
    db: &'d Db,
    ptr: Handle,
    class: u32,
    pub len: usize,
}
impl<'d> Rows<'d> {
    pub fn at(&self, i: usize) -> Result<Object<'d>> {
        let api = self.db.api;
        let ptr = api.handle(unsafe { (api.results_get_object)(self.ptr.0, i) })?;
        Ok(Object {
            db: self.db,
            ptr,
            class: self.class,
        })
    }
}
impl Db {
    pub fn open(path: &Path) -> Result<Self> {
        if API.get().is_none() {
            let _ = API.set(Api::load()?);
        }
        let api = API.get().unwrap();
        let name = CString::new(path.to_string_lossy().as_bytes())?;
        unsafe {
            let cfg = api.handle((api.config_new)())?;
            // Immutable, single-threaded snapshot with notifications disabled.
            extern "C" fn noop(_: Ptr, _: Ptr) {}
            extern "C" fn same(a: Ptr, b: Ptr) -> bool {
                a == b
            }
            extern "C" fn local(_: Ptr) -> bool {
                true
            }
            extern "C" fn notifications(_: Ptr) -> bool {
                false
            }
            let scheduler = api.handle((api.scheduler_new)(
                cfg.0,
                std::ptr::null_mut(),
                noop,
                local,
                same,
                notifications,
            ))?;
            (api.config_set_scheduler)(cfg.0, scheduler.0);
            (api.config_set_path)(cfg.0, name.as_ptr());
            (api.config_set_schema_mode)(cfg.0, 1); // RLM_SCHEMA_MODE_IMMUTABLE
            let db = api.handle((api.open)(cfg.0))?;
            Ok(Self {
                db,
                api,
                props: Default::default(),
            })
        }
    }
    pub fn rows(&self, name: &str) -> Result<Option<Rows<'_>>> {
        let api = self.api;
        let mut c = Class::default();
        let mut found = false;
        unsafe {
            api.check((api.find_class)(
                self.db.0,
                CString::new(name)?.as_ptr(),
                &mut found,
                &mut c,
            ))?;
            if !found {
                return Ok(None);
            }
            let ptr = api.handle((api.object_find_all)(self.db.0, c.key))?;
            let mut len = 0;
            api.check((api.results_count)(ptr.0, &mut len))?;
            Ok(Some(Rows {
                ptr,
                db: self,
                class: c.key,
                len,
            }))
        }
    }
    fn linked(&self, v: Value) -> Result<Object<'_>> {
        ensure!(v.kind == 10, "Неожиданная ссылка в базе карт");
        let class = v.a as u32;
        let ptr = self
            .api
            .handle(unsafe { (self.api.get_object)(self.db.0, class, v.b as i64) })?;
        Ok(Object {
            db: self,
            class,
            ptr,
        })
    }
}
impl<'d> Object<'d> {
    fn prop(&self, name: &'static str) -> Result<(i64, i32)> {
        let mut props = self.db.props.borrow_mut();
        if let Some(&v) = props.get(&(self.class, name)) {
            return Ok(v);
        }
        let mut p = Property::default();
        let mut found = false;
        let api = self.db.api;
        api.check(unsafe {
            (api.find_property)(
                self.db.db.0,
                self.class,
                CString::new(name)?.as_ptr(),
                &mut found,
                &mut p,
            )
        })?;
        ensure!(found, "Неизвестный формат базы osu! ({name})");
        props.insert((self.class, name), (p.key, p.collection));
        Ok((p.key, p.collection))
    }
    fn val(&self, name: &'static str) -> Result<Value> {
        let mut v = Value::default();
        let api = self.db.api;
        let (key, col) = self.prop(name)?;
        ensure!(col == 0, "Неверный тип поля {name}");
        api.check(unsafe { (api.get_value)(self.ptr.0, key, &mut v) })?;
        Ok(v)
    }
    pub fn text(&self, n: &'static str) -> String {
        self.val(n).map(|v| v.text()).unwrap_or_default()
    }
    pub fn num(&self, n: &'static str) -> f64 {
        let v = self.val(n).unwrap_or_default();
        match v.kind {
            1 | 5 => v.a as i64 as f64,
            2 => v.a as u8 as f64,
            6 => f32::from_bits(v.a as u32) as f64,
            7 => f64::from_bits(v.a),
            _ => 0.,
        }
    }
    pub fn preview(&self) -> Option<u32> {
        let value = self.val("PreviewTime").ok()?;
        if !matches!(value.kind, 1 | 5 | 6 | 7) {
            return None;
        }
        let n = self.num("PreviewTime");
        (0.0..86_400_000.0).contains(&n).then_some(n as u32)
    }
    pub fn link(&self, n: &'static str) -> Result<Option<Object<'d>>> {
        let v = self.val(n)?;
        if v.kind == 0 {
            Ok(None)
        } else {
            self.db.linked(v).map(Some)
        }
    }
    fn each<T>(&self, n: &'static str, f: impl Fn(Value) -> Result<T>) -> Result<Vec<T>> {
        let a = self.db.api;
        let (k, col) = self.prop(n)?;
        let (get, size, at) = match col {
            1 => (a.get_list, a.list_size, a.list_get),
            2 => (a.get_set, a.set_size, a.set_get),
            _ => bail!("Ожидался список {n}"),
        };
        let mut count = 0;
        unsafe {
            let p = a.handle(get(self.ptr.0, k))?;
            a.check(size(p.0, &mut count))?;
            (0..count)
                .map(|i| {
                    let mut v = Value::default();
                    a.check(at(p.0, i, &mut v))?;
                    f(v)
                })
                .collect()
        }
    }
    pub fn objects(&self, n: &'static str) -> Result<Vec<Object<'d>>> {
        self.each(n, |v| self.db.linked(v))
    }
    pub fn strings(&self, n: &'static str) -> Result<Vec<String>> {
        self.each(n, |v| Ok(v.text()))
    }
}
