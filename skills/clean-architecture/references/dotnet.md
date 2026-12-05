# C# / .NET

## Reference layout

One project per layer, so the compiler enforces the dependency rule:

```
src/
  App.Domain/          Entities, ValueObjects, Errors
  App.Application/     UseCases/RegisterStudent/RegisterStudentHandler.cs
                       Ports/IStudentRepository.cs, IClock.cs
  App.Infrastructure/  Persistence/AppDbContext.cs, Configurations/StudentConfiguration.cs,
                       Persistence/StudentRepository.cs (implements IStudentRepository)
  App.Api/             Endpoints or Controllers, Dtos, Program.cs (composition root)
tests/
  App.Domain.Tests/  App.Application.Tests/  App.Api.Tests/
```

Project references:
- `Application` → `Domain`
- `Infrastructure` → `Application`
- `Api` → `Application`, and `Infrastructure` only for DI registration in `Program.cs`

## Conventions

- Value objects as `record` or `readonly record struct`, validated at creation.
- EF Core mapping with Fluent API (`IEntityTypeConfiguration<T>`) in Infrastructure. No data annotations on domain types.
- `DbContext` never leaks outside Infrastructure; the application only sees `IStudentRepository`.
- Each layer exposes an extension method for DI (`services.AddApplication()`, `services.AddInfrastructure(config)`).
- Do not add MediatR or another mediator if the project does not already use one; a plain handler class is enough.
- Domain errors translated to `ProblemDetails` in the Api layer.

## Enforce with NetArchTest

```csharp
[Fact]
public void Domain_does_not_depend_on_other_layers()
{
    var result = Types.InAssembly(typeof(Student).Assembly)
        .ShouldNot().HaveDependencyOnAny("App.Application", "App.Infrastructure", "App.Api",
                                          "Microsoft.EntityFrameworkCore")
        .GetResult();
    Assert.True(result.IsSuccessful);
}

[Fact]
public void Api_uses_infrastructure_only_for_wiring()
{
    // Endpoints and controllers go through use cases; only Program.cs registers Infrastructure.
    var result = Types.InAssembly(typeof(Program).Assembly)
        .That().DoNotHaveName("Program")
        .ShouldNot().HaveDependencyOn("App.Infrastructure")
        .GetResult();
    Assert.True(result.IsSuccessful);
}
```
