var classes = [];
var students = [];
var editingStudentId = 0;
var monthDays = 31;

function showMessage(elementId, text, color) {
  document.getElementById(elementId).innerHTML = '<span class="' + color + '">' + text + '</span>';
}

function sendToServer(link, method, data) {
  return fetch(link, {
    method: method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data || {})
  }).then(function (result) {
    return result.json();
  });
}

function today() {
  var now = new Date();
  var month = String(now.getMonth() + 1);
  if (month.length === 1) month = '0' + month;
  var day = String(now.getDate());
  if (day.length === 1) day = '0' + day;
  return now.getFullYear() + '-' + month + '-' + day;
}

function thisMonth() {
  var now = new Date();
  var month = String(now.getMonth() + 1);
  if (month.length === 1) month = '0' + month;
  return now.getFullYear() + '-' + month;
}

function daysOfMonth(monthValue) {
  var pieces = monthValue.split('-');
  return new Date(Number(pieces[0]), Number(pieces[1]), 0).getDate();
}

function putClassesIn(selectId, allOption) {
  var select = document.getElementById(selectId);
  select.innerHTML = '';
  if (allOption) {
    select.innerHTML = '<option value="all">All classes</option>';
  }
  classes.forEach(function (item) {
    select.innerHTML += '<option value="' + item.id + '">' + item.name + '</option>';
  });
}

function loadClasses() {
  return fetch('/api/classes').then(function (result) {
    return result.json();
  }).then(function (data) {
    classes = data;
    putClassesIn('filterClass', true);
    putClassesIn('studentClass', false);
    putClassesIn('attClass', false);
    putClassesIn('regClass', false);
    putClassesIn('repClass', false);
  });
}

function showTab(name) {
  var tabs = document.querySelectorAll('.tab');
  var pages = document.querySelectorAll('.page');

  for (var i = 0; i < tabs.length; i++) tabs[i].classList.remove('on');
  for (var j = 0; j < pages.length; j++) pages[j].classList.remove('on');

  document.getElementById(name).classList.add('on');

  for (var k = 0; k < tabs.length; k++) {
    if (tabs[k].innerHTML.toLowerCase().indexOf(name) !== -1) tabs[k].classList.add('on');
  }

  if (name === 'students') loadStudents();
  if (name === 'attendance') loadAttendance();
  if (name === 'register') showRegister();
  if (name === 'report') showReport();
}

function doLogout() {
  sendToServer('/api/logout', 'POST').then(function () {
    location.href = '/login.html';
  });
}

function resetStudentForm() {
  editingStudentId = 0;
  document.getElementById('rollNo').value = '';
  document.getElementById('studentName').value = '';
  document.getElementById('studentSaveButton').innerHTML = 'Add Student';
  document.getElementById('studentCancelButton').style.display = 'none';
  document.getElementById('studentFormTitle').innerHTML = 'Add a new student';
}

function saveStudent() {
  var rollNo = document.getElementById('rollNo').value.trim();
  var name = document.getElementById('studentName').value.trim();
  var classId = document.getElementById('studentClass').value;

  if (rollNo === '' || name === '' || classId === '') {
    alert('Please fill roll number, name and class');
    return;
  }

  var data = { roll_no: rollNo, name: name, class_id: classId };
  var link = '/api/students';
  var method = 'POST';

  if (editingStudentId !== 0) {
    link = '/api/students/' + editingStudentId;
    method = 'PUT';
  }

  sendToServer(link, method, data).then(function (answer) {
    if (answer.error) {
      alert(answer.error);
      return;
    }
    resetStudentForm();
    loadStudents();
  });
}

function editStudent(id) {
  for (var i = 0; i < students.length; i++) {
    if (students[i].id === id) {
      document.getElementById('rollNo').value = students[i].roll_no;
      document.getElementById('studentName').value = students[i].name;
      document.getElementById('studentClass').value = students[i].class_id;
      break;
    }
  }

  editingStudentId = id;
  document.getElementById('studentSaveButton').innerHTML = 'Update Student';
  document.getElementById('studentCancelButton').style.display = '';
  document.getElementById('studentFormTitle').innerHTML = 'Editing student number ' + id;
}

function deleteStudent(id) {
  var answer = confirm('Delete this student? His attendance will also be removed.');
  if (answer === false) return;

  sendToServer('/api/students/' + id, 'DELETE').then(function () {
    loadStudents();
    loadClasses();
  });
}

function loadStudents() {
  var chosen = document.getElementById('filterClass').value;
  var link = '/api/students';
  if (chosen !== 'all') link = '/api/students?class_id=' + chosen;

  return fetch(link).then(function (result) {
    return result.json();
  }).then(function (data) {
    students = data;

    var html = '<tr><th>Roll No</th><th>Name</th><th>Class</th><th>Actions</th></tr>';
    data.forEach(function (student) {
      html += '<tr>' +
        '<td>' + student.roll_no + '</td>' +
        '<td>' + student.name + '</td>' +
        '<td>' + student.class_name + '</td>' +
        '<td>' +
        '<button class="small" onclick="editStudent(' + student.id + ')">Edit</button> ' +
        '<button class="small red" onclick="deleteStudent(' + student.id + ')">Delete</button>' +
        '</td></tr>';
    });

    if (data.length === 0) {
      html += '<tr><td colspan="4">No students found</td></tr>';
    }

    document.getElementById('studentTable').innerHTML = html;
  });
}

function addClass() {
  var name = document.getElementById('className').value.trim();

  if (name === '') {
    alert('Please type the class name');
    return;
  }

  sendToServer('/api/classes', 'POST', { name: name }).then(function (answer) {
    if (answer.error) {
      alert(answer.error);
      return;
    }
    document.getElementById('className').value = '';
    loadClasses().then(function () {
      showClassList();
    });
  });
}

function deleteClass(id) {
  var answer = confirm('Delete this class? All students of this class will also be deleted.');
  if (answer === false) return;

  sendToServer('/api/classes/' + id, 'DELETE').then(function () {
    loadClasses().then(function () {
      showClassList();
    });
  });
}

function showClassList() {
  var html = '<tr><th>Id</th><th>Name</th><th>Students</th><th>Actions</th></tr>';

  classes.forEach(function (item) {
    html += '<tr>' +
      '<td>' + item.id + '</td>' +
      '<td>' + item.name + '</td>' +
      '<td>' + item.student_count + '</td>' +
      '<td><button class="small red" onclick="deleteClass(' + item.id + ')">Delete</button></td>' +
      '</tr>';
  });

  if (classes.length === 0) {
    html += '<tr><td colspan="4">No classes yet</td></tr>';
  }

  document.getElementById('classTable').innerHTML = html;
}

function markOne(studentId, status) {
  var classId = document.getElementById('attClass').value;
  var date = document.getElementById('attDate').value;

  if (classId === '' || date === '') {
    alert('Please choose a class and a date first');
    return;
  }

  var data = {
    class_id: classId,
    date: date,
    records: [{ student_id: studentId, status: status }]
  };

  sendToServer('/api/attendance', 'POST', data).then(function (answer) {
    if (answer.error) {
      alert(answer.error);
      return;
    }
    showMessage('attMessage', 'Saved ' + status + ' for ' + date, 'green');
    paintMarkButtons(studentId, status);
  });
}

function paintMarkButtons(studentId, status) {
  var row = document.getElementById('att_' + studentId);
  var buttons = row.querySelectorAll('button');

  for (var i = 0; i < buttons.length; i++) {
    buttons[i].className = 'mark';
    if (buttons[i].innerHTML === status) {
      buttons[i].className = 'mark on ' + status;
    }
  }
}

function markAllPresent() {
  var classId = document.getElementById('attClass').value;
  var date = document.getElementById('attDate').value;

  if (classId === '' || date === '') {
    alert('Please choose a class and a date first');
    return;
  }
  if (students.length === 0) {
    alert('This class has no students');
    return;
  }

  var records = [];
  for (var i = 0; i < students.length; i++) {
    paintMarkButtons(students[i].id, 'P');
    records.push({ student_id: students[i].id, status: 'P' });
  }

  sendToServer('/api/attendance', 'POST', { class_id: classId, date: date, records: records })
    .then(function (answer) {
      if (answer.error) {
        alert(answer.error);
        return;
      }
      showMessage('attMessage', 'All students marked present', 'green');
    });
}

function clearAttendance() {
  var classId = document.getElementById('attClass').value;
  var date = document.getElementById('attDate').value;

  if (classId === '' || date === '') {
    alert('Please choose a class and a date first');
    return;
  }
  if (confirm('Remove all marks of ' + date + '?')) {
    fetch('/api/attendance?class_id=' + classId + '&date=' + date, { method: 'DELETE' })
      .then(function () {
        loadAttendance();
        showMessage('attMessage', 'Cleared', 'green');
      });
  }
}

function loadAttendance() {
  var table = document.getElementById('attTable');
  var classId = document.getElementById('attClass').value;
  var date = document.getElementById('attDate').value;

  table.innerHTML = '<tr><th>Roll No</th><th>Name</th><th>Present</th><th>Absent</th><th>Late</th></tr>';
  document.getElementById('attMessage').innerHTML = '';

  if (classId === '' || date === '') return;

  fetch('/api/students?class_id=' + classId).then(function (result) {
    return result.json();
  }).then(function (list) {
    students = list;
    if (list.length === 0) {
      table.innerHTML += '<tr><td colspan="5">This class has no students</td></tr>';
      return null;
    }

    return fetch('/api/attendance?class_id=' + classId + '&date=' + date).then(function (result) {
      return result.json();
    }).then(function (saved) {
      var html = '<tr><th>Roll No</th><th>Name</th><th>Present</th><th>Absent</th><th>Late</th></tr>';

      list.forEach(function (student) {
        var oldStatus = '';
        saved.forEach(function (row) {
          if (row.student_id === student.id) oldStatus = row.status;
        });

        html += '<tr id="att_' + student.id + '">' +
          '<td>' + student.roll_no + '</td>' +
          '<td>' + student.name + '</td>' +
          '<td><button class="mark' + (oldStatus === 'P' ? ' on P' : '') + '" ' +
          'onclick="markOne(' + student.id + ', \'P\')">P</button></td>' +
          '<td><button class="mark' + (oldStatus === 'A' ? ' on A' : '') + '" ' +
          'onclick="markOne(' + student.id + ', \'A\')">A</button></td>' +
          '<td><button class="mark' + (oldStatus === 'L' ? ' on L' : '') + '" ' +
          'onclick="markOne(' + student.id + ', \'L\')">L</button></td>' +
          '</tr>';
      });

      table.innerHTML = html;
    });
  });
}

function showRegister() {
  var classId = document.getElementById('regClass').value;
  var month = document.getElementById('regMonth').value;
  var box = document.getElementById('regTable');

  if (classId === '' || month === '') {
    box.innerHTML = '<p class="hint">Choose a class and a month.</p>';
    return;
  }

  monthDays = daysOfMonth(month);
  var first = month + '-01';
  var last = month + '-' + monthDays;

  fetch('/api/students?class_id=' + classId).then(function (result) {
    return result.json();
  }).then(function (list) {
    if (list.length === 0) {
      box.innerHTML = '<p class="hint">This class has no students.</p>';
      return null;
    }

    return fetch('/api/register?class_id=' + classId + '&from=' + first + '&to=' + last)
      .then(function (result) {
        return result.json();
      }).then(function (marks) {
        var lookup = {};
        marks.forEach(function (row) {
          lookup[row.student_id + '-' + row.attend_date] = row.status;
        });

        var header = '<tr><th>Roll</th><th>Name</th>';
        for (var d = 1; d <= monthDays; d++) header += '<th>' + d + '</th>';
        header += '<th>%</th></tr>';

        var html = header;
        list.forEach(function (student) {
          var present = 0;
          var marked = 0;

          html += '<tr><td>' + student.roll_no + '</td><td>' + student.name + '</td>';

          for (var day = 1; day <= monthDays; day++) {
            var date = month + '-' + (day < 10 ? '0' + day : day);
            var status = lookup[student.id + '-' + date];

            if (status !== undefined) {
              marked = marked + 1;
              if (status === 'P') present = present + 1;
            }

            html += '<td>' + (status ? '<span class="regBox ' + status + '">' + status + '</span>' : '') + '</td>';
          }

          var percent = marked === 0 ? 0 : Math.round((present / marked) * 100);
          html += '<td><b>' + percent + '%</b></td></tr>';
        });

        box.innerHTML = '<table class="scroll">' + html + '</table>';
      });
  });
}

function showReport() {
  var classId = document.getElementById('repClass').value;
  var from = document.getElementById('repFrom').value;
  var to = document.getElementById('repTo').value;

  if (classId === '' || from === '' || to === '') {
    document.getElementById('repTable').innerHTML = '';
    return;
  }

  fetch('/api/report?class_id=' + classId + '&from=' + from + '&to=' + to)
    .then(function (result) {
      return result.json();
    }).then(function (list) {

      var totalPresent = 0;
      var totalAbsent = 0;
      var totalLate = 0;

      var html = '<tr><th>Roll No</th><th>Name</th><th>Present</th><th>Absent</th>' +
        '<th>Late</th><th>Total Days</th><th>Percentage</th></tr>';

      list.forEach(function (row) {
        totalPresent = totalPresent + Number(row.present);
        totalAbsent = totalAbsent + Number(row.absent);
        totalLate = totalLate + Number(row.late);

        var percent = Number(row.total) === 0 ? 0 : Math.round((Number(row.present) / Number(row.total)) * 100);

        html += '<tr>' +
          '<td>' + row.roll_no + '</td>' +
          '<td>' + row.name + '</td>' +
          '<td class="green">' + row.present + '</td>' +
          '<td class="red">' + row.absent + '</td>' +
          '<td>' + row.late + '</td>' +
          '<td>' + row.total + '</td>' +
          '<td><b>' + percent + '%</b></td>' +
          '</tr>';
      });

      if (list.length === 0) html += '<tr><td colspan="7">This class has no students</td></tr>';

      document.getElementById('repTable').innerHTML = html;
      document.getElementById('repSummary').innerHTML =
        '<div class="cards">' +
        '<div class="card"><b>' + totalPresent + '</b>Present</div>' +
        '<div class="card"><b>' + totalAbsent + '</b>Absent</div>' +
        '<div class="card"><b>' + totalLate + '</b>Late</div>' +
        '</div>';
    });
}

fetch('/api/whoami').then(function (result) {
  return result.json();
}).then(function (data) {
  if (data.username === null) {
    location.href = '/login.html';
    return;
  }

  document.getElementById('who').innerHTML = 'Logged in as ' + data.username;

  loadClasses().then(function () {
    showClassList();
    showTab('students');
  });
});

document.getElementById('attDate').value = today();
document.getElementById('regMonth').value = thisMonth();
document.getElementById('repFrom').value = thisMonth() + '-01';
document.getElementById('repTo').value = today();
document.getElementById('studentCancelButton').style.display = 'none';