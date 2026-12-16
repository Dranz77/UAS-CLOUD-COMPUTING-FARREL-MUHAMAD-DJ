const STORAGE_KEY = "unpam_cloud_bucket_storage_v2";
const ALLOWED_EXTENSIONS = ["pdf", "docx", "xlsx", "jpg", "jpeg"];

function makeSampleFile(name, ext, size, textContent) {
  const mimeMap = {
    pdf: "application/pdf",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    jpg: "image/jpeg",
    jpeg: "image/jpeg"
  };
  const payload = textContent || `Dokumen akademik: ${name}`;
  const base64 = btoa(unescape(encodeURIComponent(payload)));
  return {
    name,
    ext,
    size,
    uploadedAt: "16/12/2026, 11.20.00",
    dataUrl: `data:${mimeMap[ext] || "application/octet-stream"};base64,${base64}`
  };
}

// Data awal lengkap 5 bucket + folder + minimal 3 file contoh per bucket
const defaultData = {
  "bucket-akademik": {
    folders: {
      Data_Mahasiswa: [
        makeSampleFile("data-mahasiswa-04sife004.xlsx", "xlsx", 24576, "NIM,Nama,Kelas\n241011700281,Farrel Muhamad Djukardi,04SIFE004")
      ],
      Data_Nilai: [],
      Kartu_Rencana_Studi: [
        makeSampleFile("krs-semester-5.pdf", "pdf", 51200, "KRS Semester Gasal 2026/2027 - Cloud Computing")
      ],
      Transkrip_Nilai: [
        makeSampleFile("transkrip-sementara.docx", "docx", 32768, "Rekap Transkrip Nilai Sementara Mahasiswa")
      ]
    },
    files: []
  },
  "bucket-dosen": {
    folders: {
      Data_Dosen: [
        makeSampleFile("profil-dosen-pengampu.jpg", "jpg", 81920, "Foto Profil Dosen Pengampu")
      ],
      RPS: [
        makeSampleFile("rps-cloud-computing.pdf", "pdf", 65536, "Rencana Pembelajaran Semester - Cloud Computing")
      ],
      Materi_Pengajaran: [
        makeSampleFile("kontrak-kuliah-uas.docx", "docx", 28672, "Kontrak Kuliah & Ketentuan UAS")
      ]
    },
    files: []
  },
  "bucket-materi": {
    folders: {
      Modul_Kuliah: [
        makeSampleFile("modul-bucket-storage.pdf", "pdf", 102400, "Modul Praktikum Bucket Storage Cloud Computing"),
        makeSampleFile("panduan-deploy-cloud.docx", "docx", 40960, "Panduan Deployment Aplikasi Web ke Cloud")
      ],
      Slide_Presentasi: [
        makeSampleFile("rekap-arsitektur-cloud.xlsx", "xlsx", 36864, "Komponen,Fungsi,Keterangan\nFrontend,UI,Bucket Storage")
      ]
    },
    files: []
  },
  "bucket-administrasi": {
    folders: {
      Surat_Menyurat: [
        makeSampleFile("surat-keterangan-aktif.pdf", "pdf", 45056, "Surat Keterangan Mahasiswa Aktif")
      ],
      Laporan_Keuangan: [
        makeSampleFile("rekap-biaya-operasional.xlsx", "xlsx", 30720, "Item,Estimasi\nCloud Hosting,Gratis Tier")
      ]
    },
    files: [
      makeSampleFile("form-administrasi-akademik.docx", "docx", 22528, "Formulir Administrasi Akademik")
    ]
  },
  "bucket-arsip": {
    folders: {
      Arsip_Skripsi: [
        makeSampleFile("outline-penelitian.pdf", "pdf", 73728, "Outline Penelitian Sistem Informasi")
      ],
      Arsip_Wisuda: [
        makeSampleFile("checklist-kelulusan.docx", "docx", 26624, "Checklist Persyaratan Administrasi")
      ]
    },
    files: [
      makeSampleFile("dokumentasi-kegiatan-kampus.jpg", "jpg", 94208, "Dokumentasi Kegiatan Kampus")
    ]
  }
};

let buckets = JSON.parse(localStorage.getItem(STORAGE_KEY)) || defaultData;
let activeBucket = Object.keys(buckets)[0] || null;
let activeFolder = null;
let searchQuery = "";
let modalMode = null;

const bucketListEl = document.getElementById("bucket-list");
const storageSummaryEl = document.getElementById("storage-summary");
const breadcrumbEl = document.getElementById("breadcrumb");
const dropTargetPathEl = document.getElementById("drop-target-path");
const searchInputEl = document.getElementById("search-input");
const fileInputEl = document.getElementById("file-input");
const dropZoneEl = document.getElementById("drop-zone");
const emptyStateEl = document.getElementById("empty-state");
const itemsTableEl = document.getElementById("items-table");
const itemsTbodyEl = document.getElementById("items-tbody");

const modalBackdropEl = document.getElementById("modal-backdrop");
const modalTitleEl = document.getElementById("modal-title");
const modalDescEl = document.getElementById("modal-desc");
const modalInputEl = document.getElementById("modal-input");

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(buckets));
}

function formatBytes(bytes) {
  if (!bytes || bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

function countBucketFiles(bucketObj) {
  let fileCount = bucketObj.files.length;
  Object.values(bucketObj.folders).forEach((arr) => {
    fileCount += arr.length;
  });
  return fileCount;
}

function calculateTotalSize() {
  let total = 0;
  Object.values(buckets).forEach((b) => {
    b.files.forEach((f) => (total += f.size || 0));
    Object.values(b.folders).forEach((arr) => {
      arr.forEach((f) => (total += f.size || 0));
    });
  });
  return total;
}

function renderSidebar() {
  bucketListEl.innerHTML = "";
  const bucketNames = Object.keys(buckets);

  bucketNames.forEach((name) => {
    const fileCount = countBucketFiles(buckets[name]);
    const li = document.createElement("li");
    li.className = `bucket-item ${name === activeBucket ? "active" : ""}`;
    li.innerHTML = `
      <span>${name}</span>
      <span class="bucket-count">${fileCount} file</span>
    `;
    li.onclick = () => {
      activeBucket = name;
      activeFolder = null;
      searchQuery = "";
      searchInputEl.value = "";
      render();
    };
    bucketListEl.appendChild(li);
  });

  storageSummaryEl.textContent = `Total terpakai: ${formatBytes(
    calculateTotalSize()
  )} di ${bucketNames.length} bucket`;
}

function renderHeader() {
  if (!activeBucket) {
    breadcrumbEl.innerHTML = `<span class="bucket-title">Tidak ada bucket</span>`;
    dropTargetPathEl.textContent = "-";
    return;
  }

  if (activeFolder) {
    breadcrumbEl.innerHTML = `
      <span class="bucket-title breadcrumb-link" id="back-to-root">${activeBucket}</span>
      <span class="bucket-title"> / ${activeFolder}</span>
    `;
    document.getElementById("back-to-root").onclick = () => {
      activeFolder = null;
      render();
    };
    dropTargetPathEl.textContent = `${activeBucket}/${activeFolder}/`;
  } else {
    breadcrumbEl.innerHTML = `<span class="bucket-title">${activeBucket}</span>`;
    dropTargetPathEl.textContent = `${activeBucket}/`;
  }
}

function renderContent() {
  itemsTbodyEl.innerHTML = "";

  if (!activeBucket || !buckets[activeBucket]) {
    emptyStateEl.classList.remove("hidden");
    itemsTableEl.classList.add("hidden");
    return;
  }

  const currentBucket = buckets[activeBucket];
  const rows = [];

  if (searchQuery.trim() !== "") {
    const kw = searchQuery.toLowerCase();

    currentBucket.files.forEach((file, idx) => {
      if (file.name.toLowerCase().includes(kw)) {
        rows.push({ kind: "file", location: "root", index: idx, data: file });
      }
    });

    Object.entries(currentBucket.folders).forEach(([folderName, files]) => {
      if (folderName.toLowerCase().includes(kw)) {
        rows.push({ kind: "folder", name: folderName, count: files.length });
      }
      files.forEach((file, idx) => {
        if (file.name.toLowerCase().includes(kw)) {
          rows.push({ kind: "file", location: folderName, index: idx, data: file });
        }
      });
    });
  } else if (activeFolder) {
    const files = currentBucket.folders[activeFolder] || [];
    files.forEach((file, idx) => {
      rows.push({ kind: "file", location: activeFolder, index: idx, data: file });
    });
  } else {
    Object.entries(currentBucket.folders).forEach(([folderName, files]) => {
      rows.push({ kind: "folder", name: folderName, count: files.length });
    });
    currentBucket.files.forEach((file, idx) => {
      rows.push({ kind: "file", location: "root", index: idx, data: file });
    });
  }

  if (rows.length === 0) {
    emptyStateEl.textContent =
      searchQuery.trim() !== ""
        ? `Tidak ditemukan dokumen dengan kata kunci "${searchQuery}".`
        : "Folder ini kosong. Unggah file atau buat folder baru.";
    emptyStateEl.classList.remove("hidden");
    itemsTableEl.classList.add("hidden");
    return;
  }

  emptyStateEl.classList.add("hidden");
  itemsTableEl.classList.remove("hidden");

  rows.forEach((row) => {
    const tr = document.createElement("tr");

    if (row.kind === "folder") {
      tr.innerHTML = `
        <td>
          <div class="item-name-cell">📁 ${row.name}</div>
        </td>
        <td><span class="badge badge-folder">FOLDER</span></td>
        <td>${row.count} file</td>
        <td>-</td>
        <td>
          <button class="btn btn-danger-outline btn-sm">Hapus</button>
        </td>
      `;
      tr.querySelector(".item-name-cell").onclick = () => {
        activeFolder = row.name;
        searchQuery = "";
        searchInputEl.value = "";
        render();
      };
      tr.querySelector("button").onclick = () => {
        if (confirm(`Hapus folder "${row.name}" beserta seluruh isinya?`)) {
          delete buckets[activeBucket].folders[row.name];
          saveState();
          render();
        }
      };
    } else {
      const f = row.data;
      const locBadge =
        searchQuery.trim() !== "" && row.location !== "root"
          ? ` <small style="color:#6b7280">(${row.location})</small>`
          : "";

      tr.innerHTML = `
        <td>
          <div class="item-name-cell">📄 ${f.name}${locBadge}</div>
        </td>
        <td><span class="badge">${f.ext.toUpperCase()}</span></td>
        <td>${formatBytes(f.size)}</td>
        <td>${f.uploadedAt}</td>
        <td>
          <button class="btn btn-outline btn-sm btn-preview">Lihat</button>
          <button class="btn btn-danger-outline btn-sm btn-del">Hapus</button>
        </td>
      `;

      tr.querySelector(".btn-preview").onclick = () => {
        if (f.dataUrl) {
          const win = window.open();
          win.document.write(
            `<iframe src="${f.dataUrl}" frameborder="0" style="width:100%;height:100vh;"></iframe>`
          );
        } else {
          alert(
            `File: ${f.name}\nUkuran: ${formatBytes(f.size)}\nLokasi: ${activeBucket}/${row.location}`
          );
        }
      };

      tr.querySelector(".btn-del").onclick = () => {
        if (row.location === "root") {
          buckets[activeBucket].files.splice(row.index, 1);
        } else {
          buckets[activeBucket].folders[row.location].splice(row.index, 1);
        }
        saveState();
        render();
      };
    }

    itemsTbodyEl.appendChild(tr);
  });
}

function render() {
  renderSidebar();
  renderHeader();
  renderContent();
}

function handleFiles(fileList) {
  if (!activeBucket) {
    alert("Buat bucket terlebih dahulu sebelum mengunggah file.");
    return;
  }

  Array.from(fileList).forEach((file) => {
    const ext = file.name.split(".").pop().toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      alert(`Format file "${file.name}" tidak diizinkan. Gunakan PDF, DOCX, XLSX, atau JPG.`);
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const fileRecord = {
        name: file.name,
        ext: ext,
        size: file.size,
        uploadedAt: new Date().toLocaleString("id-ID"),
        dataUrl: file.size < 1500000 ? e.target.result : null
      };

      if (activeFolder) {
        buckets[activeBucket].folders[activeFolder].push(fileRecord);
      } else {
        buckets[activeBucket].files.push(fileRecord);
      }

      saveState();
      render();
    };
    reader.readAsDataURL(file);
  });
}

document.getElementById("btn-create-bucket").onclick = () => {
  modalMode = "bucket";
  modalTitleEl.textContent = "Buat Bucket Baru";
  modalDescEl.textContent = "Gunakan huruf kecil tanpa spasi (contoh: bucket-keuangan).";
  modalInputEl.value = "";
  modalBackdropEl.classList.remove("hidden");
  modalInputEl.focus();
};

document.getElementById("btn-new-folder").onclick = () => {
  if (!activeBucket) return alert("Pilih atau buat bucket terlebih dahulu.");
  if (activeFolder) return alert("Kembali ke root bucket untuk membuat folder baru.");
  modalMode = "folder";
  modalTitleEl.textContent = `Buat Folder di ${activeBucket}`;
  modalDescEl.textContent = "Masukkan nama folder (contoh: Data_Mahasiswa).";
  modalInputEl.value = "";
  modalBackdropEl.classList.remove("hidden");
  modalInputEl.focus();
};

document.getElementById("modal-cancel").onclick = () => {
  modalBackdropEl.classList.add("hidden");
};

document.getElementById("modal-confirm").onclick = () => {
  const rawName = modalInputEl.value.trim();
  if (!rawName) return alert("Nama tidak boleh kosong.");

  if (modalMode === "bucket") {
    const cleanName = rawName.toLowerCase().replace(/\s+/g, "-");
    if (buckets[cleanName]) return alert("Nama bucket sudah ada.");
    buckets[cleanName] = { folders: {}, files: [] };
    activeBucket = cleanName;
    activeFolder = null;
  } else if (modalMode === "folder") {
    const cleanFolder = rawName.replace(/\s+/g, "_");
    if (buckets[activeBucket].folders[cleanFolder]) {
      return alert("Nama folder sudah ada di bucket ini.");
    }
    buckets[activeBucket].folders[cleanFolder] = [];
  }

  saveState();
  modalBackdropEl.classList.add("hidden");
  render();
};

document.getElementById("btn-delete-bucket").onclick = () => {
  if (!activeBucket) return;
  if (confirm(`Yakin ingin menghapus "${activeBucket}" beserta seluruh isinya?`)) {
    delete buckets[activeBucket];
    activeBucket = Object.keys(buckets)[0] || null;
    activeFolder = null;
    saveState();
    render();
  }
};

document.getElementById("btn-upload-file").onclick = () => {
  fileInputEl.value = "";
  fileInputEl.click();
};

fileInputEl.onchange = (e) => {
  handleFiles(e.target.files);
};

dropZoneEl.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropZoneEl.classList.add("dragover");
});

dropZoneEl.addEventListener("dragleave", () => {
  dropZoneEl.classList.remove("dragover");
});

dropZoneEl.addEventListener("drop", (e) => {
  e.preventDefault();
  dropZoneEl.classList.remove("dragover");
  handleFiles(e.dataTransfer.files);
});

searchInputEl.addEventListener("input", (e) => {
  searchQuery = e.target.value;
  renderContent();
});

render();