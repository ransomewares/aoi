fn main() {
    println!("cargo:rerun-if-changed=src/stretch.cpp");
    println!("cargo:rerun-if-changed=vendor/signalsmith");
    cc::Build::new()
        .cpp(true)
        .std("c++17")
        .flag_if_supported("/EHsc")
        .include("vendor/signalsmith")
        .file("src/stretch.cpp")
        .compile("aoi_stretch");
}
